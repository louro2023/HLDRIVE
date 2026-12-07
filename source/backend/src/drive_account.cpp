#include "drive_account.hpp"
#include "http_server.hpp"
#include "config.hpp"
#include "json_writer.hpp"
#include "console_curl.h"
#include "lifecycle.hpp"
#include <curl/curl.h>
#include <openssl/rand.h>
#include <openssl/sha.h>
#include <openssl/crypto.h>
#include <algorithm>
#include <chrono>
#include <cerrno>
#include <cctype>
#include <cstring>
#include <fcntl.h>
#include <fstream>
#include <memory>
#include <mutex>
#include <set>
#include <stdexcept>
#include <sys/stat.h>
#include <strings.h>
#include <unistd.h>
#ifdef PROSPEROMGR_PS5
extern "C" int sceUserServiceInitialize(void *);
extern "C" int sceUserServiceTerminate(void);
extern "C" int sceSystemServiceLaunchWebBrowser(const char *, void *);
#endif
namespace prospero {
namespace {
using Clock = std::chrono::steady_clock;
std::mutex account_mu;
std::string storage, client_id, client_secret, refresh_token, access_token, state, verifier, auth_error;
Clock::time_point expires{}, auth_deadline{};
constexpr const char *redirect_uri = "http://127.0.0.1:8081/api/drive/auth/callback";
static_assert(Config::kHttpPort==8081,"OAuth loopback redirect must match the HTTP listener");
constexpr const char *scope = "https://www.googleapis.com/auth/drive.readonly";
std::once_flag initialized;
void InitCurl() {
    std::call_once(initialized, [] { if(curl_global_init(CURL_GLOBAL_DEFAULT)!=CURLE_OK) throw std::runtime_error("Falha ao iniciar HTTPS."); });
}
std::string Random() {
    unsigned char bytes[32];
    if(RAND_bytes(bytes,sizeof(bytes))!=1) throw std::runtime_error("Falha ao gerar autorizacao segura.");
    constexpr char hex[]="0123456789abcdef";std::string value;
    for(auto b:bytes){value+=hex[b>>4];value+=hex[b&15];}
    return value;
}
std::string Challenge(const std::string &value) {
    unsigned char digest[SHA256_DIGEST_LENGTH];SHA256(reinterpret_cast<const unsigned char*>(value.data()),value.size(),digest);
    constexpr char alphabet[]="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    std::string out;unsigned bits=0;int count=0;
    for(unsigned char byte:digest){bits=(bits<<8)|byte;count+=8;while(count>=6){count-=6;out+=alphabet[(bits>>count)&63];}}
    if(count)out+=alphabet[(bits<<(6-count))&63];
    return out;
}
bool ValidId(const std::string &id) {
    return !id.empty()&&id.size()<=256&&std::all_of(id.begin(),id.end(),[](unsigned char c){return std::isalnum(c)||c=='_'||c=='-';});
}
void Persist() {
    const auto body=JsonWriter().Str("client_id",client_id).Str("client_secret",client_secret).Str("refresh_token",refresh_token).Done();
    const auto temp=storage+"."+Random()+".tmp";
    int fd=open(temp.c_str(),O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
    if(fd<0)throw std::runtime_error("Nao foi possivel salvar a conexao Google.");
    size_t offset=0;bool ok=true;
    while(offset<body.size()){auto n=write(fd,body.data()+offset,body.size()-offset);if(n<0&&errno==EINTR)continue;if(n<=0){ok=false;break;}offset+=static_cast<size_t>(n);}
    if(fsync(fd)!=0)ok=false;
    if(close(fd)!=0)ok=false;
    if(ok&&rename(temp.c_str(),storage.c_str())==0)return;
    unlink(temp.c_str());throw std::runtime_error("Nao foi possivel finalizar a conexao Google.");
}
struct Reply {std::string body;long status=0;};
size_t Collect(char *p,size_t size,size_t count,void *opaque) {
    auto &reply=*static_cast<Reply*>(opaque);size_t n=size*count;
    if(n>8*1024*1024-reply.body.size())return 0;
    reply.body.append(p,n);return n;
}
void Setup(CURL *c,const std::string &url) {
    console_curl_setup(c);
    curl_easy_setopt(c,CURLOPT_URL,url.c_str());
    curl_easy_setopt(c,CURLOPT_PROTOCOLS_STR,"https");
    curl_easy_setopt(c,CURLOPT_FOLLOWLOCATION,0L);
    curl_easy_setopt(c,CURLOPT_SSL_VERIFYPEER,1L);curl_easy_setopt(c,CURLOPT_SSL_VERIFYHOST,2L);
    curl_easy_setopt(c,CURLOPT_CONNECTTIMEOUT,20L);
    curl_easy_setopt(c,CURLOPT_LOW_SPEED_LIMIT,1L);curl_easy_setopt(c,CURLOPT_LOW_SPEED_TIME,30L);
}
Reply Request(const std::string &url,const std::string &form={},const std::string &token={}) {
    InitCurl();std::unique_ptr<CURL,decltype(&curl_easy_cleanup)> c(curl_easy_init(),curl_easy_cleanup);
    if(!c)throw std::runtime_error("Falha ao iniciar HTTPS.");
    Setup(c.get(),url);Reply reply;
    curl_easy_setopt(c.get(),CURLOPT_TIMEOUT,60L);
    curl_easy_setopt(c.get(),CURLOPT_WRITEFUNCTION,Collect);curl_easy_setopt(c.get(),CURLOPT_WRITEDATA,&reply);
    curl_slist *raw=nullptr;
    if(!token.empty())raw=curl_slist_append(raw,("Authorization: Bearer "+token).c_str());
    if(!form.empty()){raw=curl_slist_append(raw,"Content-Type: application/x-www-form-urlencoded");curl_easy_setopt(c.get(),CURLOPT_POSTFIELDS,form.c_str());}
    std::unique_ptr<curl_slist,decltype(&curl_slist_free_all)> headers(raw,curl_slist_free_all);
    curl_easy_setopt(c.get(),CURLOPT_HTTPHEADER,raw);
    auto code=curl_easy_perform(c.get());curl_easy_getinfo(c.get(),CURLINFO_RESPONSE_CODE,&reply.status);
    if(code!=CURLE_OK)throw std::runtime_error("Falha HTTPS Google (curl "+std::to_string(code)+"). Confira rede, data e certificados do PS5.");
    return reply;
}
void AcceptToken(const Reply &reply) {
    if(reply.status!=200){
        auto reason=JsonExtractString(reply.body,"error");
        if(reason=="invalid_grant"){access_token.clear();refresh_token.clear();Persist();}
        throw std::runtime_error("Autorizacao Google recusada. Confira as credenciais ou conecte novamente (HTTP "+std::to_string(reply.status)+").");
    }
    auto token=JsonExtractString(reply.body,"access_token");
    if(token.empty()||token.find_first_of("\r\n")!=std::string::npos)throw std::runtime_error("Resposta OAuth invalida.");
    auto granted=JsonExtractString(reply.body,"scope");
    if(!granted.empty()&&(" "+granted+" ").find(std::string(" ")+scope+" ")==std::string::npos)
        throw std::runtime_error("Autorize a leitura e o download dos arquivos do Drive.");
    auto refreshed=JsonExtractString(reply.body,"refresh_token");
    if(!refreshed.empty())refresh_token=refreshed;
    access_token=token;expires=Clock::now()+std::chrono::seconds(std::max(1,JsonExtractInt(reply.body,"expires_in",3600)-60));
    Persist();
}
std::string Token() {
    std::lock_guard<std::mutex> lock(account_mu);
    if(!access_token.empty()&&Clock::now()<expires)return access_token;
    if(refresh_token.empty())throw std::runtime_error("Conecte sua conta Google no HLDRIVE.");
    AcceptToken(Request("https://oauth2.googleapis.com/token","grant_type=refresh_token&client_id="+hldrive::Encode(client_id)+"&client_secret="+hldrive::Encode(client_secret)+"&refresh_token="+hldrive::Encode(refresh_token)));
    return access_token;
}
Reply Api(const std::string &path) {
    auto token=Token();auto reply=Request("https://www.googleapis.com/drive/v3/"+path,{},token);
    if(reply.status==401){
        {std::lock_guard<std::mutex> lock(account_mu);if(access_token==token)expires={};}
        reply=Request("https://www.googleapis.com/drive/v3/"+path,{},Token());
    }
    if(reply.status!=200)throw std::runtime_error("Drive API recusou o acesso (HTTP "+std::to_string(reply.status)+"). Confira permissao, cota e se a API Google Drive esta ativada.");
    return reply;
}
HttpResponse Error(const std::string &s,int code=400){return HttpResponse::Json(JsonWriter().Str("error",s).Done(),code);}
struct Admission {
    bool held=BeginDriveMaintenance();
    ~Admission(){if(held)EndDriveMaintenance();}
};
struct DownloadContext {
    int fd=-1;long status=0;long long written=0,expected=-1;
    bool disk_error=false;std::string content_type,location;
    prosperomgr_ps5_http_progress_fn progress;void *progress_data;
    prosperomgr_ps5_http_cancel_fn cancel;void *cancel_data;
    Clock::time_point publish{};
};
size_t MediaHeader(char *p,size_t size,size_t count,void *opaque) {
    auto &ctx=*static_cast<DownloadContext*>(opaque);size_t n=size*count;
    if(n>=5&&!std::memcmp(p,"HTTP/",5)){ctx.status=0;std::sscanf(p,"HTTP/%*s %ld",&ctx.status);ctx.content_type.clear();ctx.location.clear();}
    if(n>=13&&!strncasecmp(p,"Content-Type:",13)){ctx.content_type.assign(p+13,n-13);std::transform(ctx.content_type.begin(),ctx.content_type.end(),ctx.content_type.begin(),[](unsigned char c){return std::tolower(c);});}
    if(n>=9&&!strncasecmp(p,"Location:",9)){size_t begin=9,end=n;while(begin<end&&std::isspace(static_cast<unsigned char>(p[begin])))++begin;while(end>begin&&std::isspace(static_cast<unsigned char>(p[end-1])))--end;ctx.location.assign(p+begin,end-begin);}
    return n;
}
size_t MediaWrite(char *p,size_t size,size_t count,void *opaque) {
    auto &ctx=*static_cast<DownloadContext*>(opaque);size_t n=size*count;
    if(ctx.status>=300&&ctx.status<400)return n;
    if(ctx.status!=200||ctx.content_type.find("text/html")!=std::string::npos||ctx.content_type.find("application/json")!=std::string::npos)return 0;
    if(ctx.expected>=0&&static_cast<unsigned long long>(n)>static_cast<unsigned long long>(std::max(0LL,ctx.expected-ctx.written)))return 0;
    for(size_t offset=0;offset<n;){
        if(ctx.cancel&&ctx.cancel(ctx.cancel_data))return 0;
        ssize_t wrote=write(ctx.fd,p+offset,n-offset);
        if(wrote<0&&errno==EINTR)continue;
        if(wrote<=0){ctx.disk_error=true;return 0;}
        offset+=static_cast<size_t>(wrote);ctx.written+=wrote;
    }
    return n;
}
int MediaProgress(void *opaque,curl_off_t total,curl_off_t,curl_off_t,curl_off_t) {
    auto &ctx=*static_cast<DownloadContext*>(opaque);
    if(ctx.cancel&&ctx.cancel(ctx.cancel_data))return 1;
    auto now=Clock::now();
    if(ctx.progress&&now-ctx.publish>=std::chrono::milliseconds(250)){
        ctx.publish=now;ctx.progress(ctx.written,total>0?static_cast<long long>(total):ctx.expected,ctx.progress_data);
    }
    return 0;
}
}
bool DriveAccountConnected(){std::lock_guard<std::mutex> lock(account_mu);return !refresh_token.empty()||(!access_token.empty()&&Clock::now()<expires);}
hldrive::DriveListing ListAccountDrive(const hldrive::DriveRef &ref) {
    if(!DriveAccountConnected())throw std::runtime_error("Conecte sua conta Google no HLDRIVE.");
    if(!ValidId(ref.id))throw std::runtime_error("Pasta Google invalida.");
    hldrive::DriveListing listing;
    listing.name=ref.id=="root"?"Meu Drive":JsonExtractString(Api("files/"+ref.id+"?fields=name&supportsAllDrives=true").body,"name");
    std::string page;std::set<std::string> pages;
    do {
        auto reply=Api("files?q="+hldrive::Encode("'"+ref.id+"' in parents and trashed = false")+"&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&fields="+hldrive::Encode("nextPageToken,files(id,name,mimeType,resourceKey)")+"&pageToken="+hldrive::Encode(page));
        for(const auto &item:JsonExtractArrayItems(reply.body,"files")) {
            hldrive::DriveEntry entry;
            entry.ref={JsonExtractString(item,"id"),JsonExtractString(item,"resourceKey")};entry.name=JsonExtractString(item,"name");
            auto mime=JsonExtractString(item,"mimeType");entry.folder=mime=="application/vnd.google-apps.folder";
            if(!entry.folder&&mime.rfind("application/vnd.google-apps.",0)==0)continue;
            if(!ValidId(entry.ref.id)||!hldrive::SafeName(entry.name))throw std::runtime_error("Drive retornou um nome de arquivo incompativel com o console.");
            listing.entries.push_back(std::move(entry));
            if(listing.entries.size()>10000)throw std::runtime_error("Pasta excede 10000 itens. Abra uma subpasta menor.");
        }
        page=JsonExtractString(reply.body,"nextPageToken");
        if(!page.empty()&&(!pages.insert(page).second||pages.size()>1000))throw std::runtime_error("Paginacao repetida ou excessiva do Drive.");
    } while(!page.empty());
    return listing;
}
void DownloadAccountDrive(const hldrive::DriveRef &ref,const std::string &path,
    prosperomgr_ps5_http_progress_fn progress,void *progress_data,prosperomgr_ps5_http_cancel_fn cancel,void *cancel_data) {
    if(!ValidId(ref.id))throw std::runtime_error("Arquivo Google invalido.");
    auto metadata=Api("files/"+ref.id+"?fields=size,capabilities(canDownload)&supportsAllDrives=true");
    if(!JsonExtractBool(metadata.body,"canDownload",false))throw std::runtime_error("O proprietario nao permite baixar este arquivo.");
    auto size_text=JsonExtractString(metadata.body,"size");long long expected=-1;
    if(!size_text.empty()){size_t used=0;expected=std::stoll(size_text,&used);if(used!=size_text.size()||expected<0)throw std::runtime_error("Tamanho Google invalido.");}
    auto token=Token();
    InitCurl();std::unique_ptr<CURL,decltype(&curl_easy_cleanup)> c(curl_easy_init(),curl_easy_cleanup);
    if(!c)throw std::runtime_error("Falha ao iniciar download Google.");
    std::string url="https://www.googleapis.com/drive/v3/files/"+ref.id+"?alt=media&supportsAllDrives=true";
    Setup(c.get(),url);
    auto raw=curl_slist_append(nullptr,("Authorization: Bearer "+token).c_str());
    std::unique_ptr<curl_slist,decltype(&curl_slist_free_all)> headers(raw,curl_slist_free_all);
    curl_easy_setopt(c.get(),CURLOPT_HTTPHEADER,raw);
    DownloadContext ctx{};ctx.expected=expected;ctx.progress=progress;ctx.progress_data=progress_data;ctx.cancel=cancel;ctx.cancel_data=cancel_data;
    if(progress)progress(0,expected,progress_data);
    if(cancel&&cancel(cancel_data))throw std::runtime_error("Download cancelado.");
    ctx.fd=open(path.c_str(),O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0644);
    if(ctx.fd<0)throw std::runtime_error("Nao foi possivel criar o arquivo de download.");
    curl_easy_setopt(c.get(),CURLOPT_BUFFERSIZE,256L*1024L);
    curl_easy_setopt(c.get(),CURLOPT_HEADERFUNCTION,MediaHeader);curl_easy_setopt(c.get(),CURLOPT_HEADERDATA,&ctx);
    curl_easy_setopt(c.get(),CURLOPT_WRITEFUNCTION,MediaWrite);curl_easy_setopt(c.get(),CURLOPT_WRITEDATA,&ctx);
    curl_easy_setopt(c.get(),CURLOPT_NOPROGRESS,0L);curl_easy_setopt(c.get(),CURLOPT_XFERINFOFUNCTION,MediaProgress);curl_easy_setopt(c.get(),CURLOPT_XFERINFODATA,&ctx);
    CURLcode code=CURLE_OK;
    for(int hop=0;hop<=5;++hop) {
        curl_easy_setopt(c.get(),CURLOPT_URL,url.c_str());
        // Signed content URLs need no bearer token. Never forward the token across origins.
        curl_easy_setopt(c.get(),CURLOPT_HTTPHEADER,url.rfind("https://www.googleapis.com/",0)==0?raw:nullptr);
        code=curl_easy_perform(c.get());
        if(code!=CURLE_OK||ctx.status<300||ctx.status>=400)break;
        if(hop==5||!hldrive::SafeGoogleUrl(ctx.location)){code=CURLE_TOO_MANY_REDIRECTS;break;}
        url=ctx.location;
    }
    bool flushed=fsync(ctx.fd)==0;bool closed=close(ctx.fd)==0;
    if(cancel&&cancel(cancel_data))throw std::runtime_error("Download cancelado.");
    if(ctx.disk_error||!flushed||!closed)throw std::runtime_error("Falha ao gravar PKG. Confira espaco livre no console.");
    if(code!=CURLE_OK||ctx.status!=200)throw std::runtime_error("Download autenticado falhou (HTTP "+std::to_string(ctx.status)+", curl "+std::to_string(code)+"). Conecte novamente se HTTP 401; confira permissao e cota se HTTP 403/429.");
    if(expected>=0&&ctx.written!=expected)throw std::runtime_error("Download incompleto: tamanho diferente do informado pelo Google.");
    if(progress)progress(ctx.written,expected,progress_data);
}
void RegisterDriveAccountRoutes(HttpServer *server,const Config &cfg) {
    storage=cfg.root_dir+"/google-account.json";
    struct stat st{};
    if(lstat(storage.c_str(),&st)==0&&S_ISREG(st.st_mode)&&st.st_nlink==1&&st.st_size<=16384){
        std::ifstream f(storage);std::string saved((std::istreambuf_iterator<char>(f)),{});
        client_id=JsonExtractString(saved,"client_id");client_secret=JsonExtractString(saved,"client_secret");refresh_token=JsonExtractString(saved,"refresh_token");chmod(storage.c_str(),0600);
    }
    server->Route("GET","/api/drive/auth/status",[](const HttpRequest &) {
        std::lock_guard<std::mutex> lock(account_mu);
        auto r=HttpResponse::Json(JsonWriter().Bool("configured",!client_id.empty()).Bool("connected",!refresh_token.empty()||(!access_token.empty()&&Clock::now()<expires)).Bool("pending",!state.empty()&&Clock::now()<auth_deadline).Str("client_id",client_id).Str("error",auth_error).Done());
        r.extra_headers["Cache-Control"]="no-store";return r;
    });
    server->Route("POST","/api/drive/auth/config",[](const HttpRequest &req) {
        Admission guard;if(!guard.held)return Error("Aguarde as transferencias antes de configurar a conta.",409);
        std::lock_guard<std::mutex> lock(account_mu);
        auto id=JsonExtractString(req.body,"client_id"),secret=JsonExtractString(req.body,"client_secret");
        constexpr char suffix[]=".apps.googleusercontent.com";
        if(id.size()<=sizeof(suffix)-1||id.size()>256||id.compare(id.size()-(sizeof(suffix)-1),sizeof(suffix)-1,suffix)!=0||id.find_first_of("\r\n ")!=std::string::npos||secret.empty()||secret.size()>256||secret.find_first_of("\r\n")!=std::string::npos)
            return Error("Informe o ID e o segredo de um cliente OAuth do tipo App para computador.");
        try {
            auto old_id=client_id,old_secret=client_secret,old_refresh=refresh_token;
            client_id=id;client_secret=secret;refresh_token.clear();
            try{Persist();}catch(...){client_id=old_id;client_secret=old_secret;refresh_token=old_refresh;throw;}
            access_token.clear();state.clear();verifier.clear();auth_error.clear();
            return HttpResponse::Json("{\"ok\":true}");
        }catch(const std::exception &e){return Error(e.what(),500);}
    });
    server->Route("POST","/api/drive/auth/start",[](const HttpRequest &) {
        Admission guard;if(!guard.held)return Error("Aguarde as transferencias antes de conectar a conta.",409);
        std::lock_guard<std::mutex> lock(account_mu);
        if(client_id.empty())return Error("Configure o cliente OAuth primeiro.");
        try {
            state=Random();verifier=Random();auth_deadline=Clock::now()+std::chrono::minutes(10);auth_error.clear();
            auto url="https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id="+hldrive::Encode(client_id)+"&redirect_uri="+hldrive::Encode(redirect_uri)+"&scope="+hldrive::Encode(scope)+"&access_type=offline&prompt=consent&state="+state+"&code_challenge="+Challenge(verifier)+"&code_challenge_method=S256";
#ifdef PROSPEROMGR_PS5
            int user=sceUserServiceInitialize(nullptr);int launched=sceSystemServiceLaunchWebBrowser(url.c_str(),nullptr);if(user==0)sceUserServiceTerminate();
            if(launched!=0){state.clear();verifier.clear();return Error("Nao foi possivel abrir a autorizacao Google no PS5.",502);}
            return HttpResponse::Json("{\"ok\":true}");
#else
            state.clear();verifier.clear();return Error("A autorizacao precisa ser aberta no navegador do PS5.",501);
#endif
        }catch(const std::exception &e){state.clear();verifier.clear();return Error(e.what(),500);}
    });
    server->Route("GET","/api/drive/auth/callback",[](const HttpRequest &req) {
        Admission guard;if(!guard.held)return Error("Aguarde as transferencias e recarregue esta pagina para concluir a autorizacao.",409);
        std::lock_guard<std::mutex> lock(account_mu);
        auto received=req.Query("state");
        if(state.empty()||Clock::now()>auth_deadline||received.size()!=state.size()||CRYPTO_memcmp(received.data(),state.data(),state.size())!=0)return Error("Autorizacao invalida ou expirada. Conecte novamente.");
        state.clear();auto proof=verifier;verifier.clear();
        try {
            if(!req.Query("error").empty()||req.Query("code").empty())throw std::runtime_error("Autorizacao Google cancelada ou recusada.");
            AcceptToken(Request("https://oauth2.googleapis.com/token","grant_type=authorization_code&code="+hldrive::Encode(req.Query("code"))+"&client_id="+hldrive::Encode(client_id)+"&client_secret="+hldrive::Encode(client_secret)+"&redirect_uri="+hldrive::Encode(redirect_uri)+"&code_verifier="+hldrive::Encode(proof)));
            auth_error.clear();
        }catch(const std::exception &e){auth_error=e.what();}
        auto response=HttpResponse::Json("{}");response.status=303;response.extra_headers["Location"]="/?console=1&drive_account=1#/drive";response.extra_headers["Cache-Control"]="no-store";response.extra_headers["Referrer-Policy"]="no-referrer";return response;
    });
    server->Route("POST","/api/drive/auth/disconnect",[](const HttpRequest &) {
        Admission guard;if(!guard.held)return Error("Aguarde as transferencias antes de desconectar a conta.",409);
        std::lock_guard<std::mutex> lock(account_mu);
        try {
            auto previous=refresh_token;refresh_token.clear();try{Persist();}catch(...){refresh_token=previous;throw;}
            access_token.clear();state.clear();verifier.clear();auth_error.clear();
            return HttpResponse::Json("{\"ok\":true}");
        }catch(const std::exception &e){return Error(e.what(),500);}
    });
}
}
