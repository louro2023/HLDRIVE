#define PROSPEROMGR_PS5
#include "../source/backend/src/drive_account.cpp"
#include <cassert>
#include <filesystem>
#include <iostream>
namespace {
std::map<std::string,prospero::RouteHandler> routes;
std::string ca_file,server_port,opened;
bool admitted=true;
int browser_result=0;
}
extern "C" void console_curl_setup(CURL *c) {
    // Every Google request is redirected at the TCP layer to our local TLS fixture.
    static curl_slist *targets=nullptr;
    if(!targets){
        targets=curl_slist_append(targets,("oauth2.googleapis.com:443:127.0.0.1:"+server_port).c_str());
        targets=curl_slist_append(targets,("www.googleapis.com:443:127.0.0.1:"+server_port).c_str());
        targets=curl_slist_append(targets,("fixture.googleusercontent.com:443:127.0.0.1:"+server_port).c_str());
    }
    curl_easy_setopt(c,CURLOPT_CONNECT_TO,targets);curl_easy_setopt(c,CURLOPT_CAINFO,ca_file.c_str());
    curl_easy_setopt(c,CURLOPT_PROXY,"");curl_easy_setopt(c,CURLOPT_NOSIGNAL,1L);
}
extern "C" int sceUserServiceInitialize(void *){return 0;}
extern "C" int sceUserServiceTerminate(){return 0;}
extern "C" int sceSystemServiceLaunchWebBrowser(const char *url,void *){opened=url;return browser_result;}
namespace prospero {
HttpServer::HttpServer(uint16_t port):port_(port){}
HttpServer::~HttpServer(){}
void HttpServer::Route(const std::string &method,const std::string &path,RouteHandler handler){routes[method+" "+path]=handler;}
bool BeginDriveMaintenance(){return admitted;}
void EndDriveMaintenance(){}
}
prospero::HttpResponse Call(const std::string &path,const std::string &body="{}",const std::map<std::string,std::string> &query={}) {
    prospero::HttpRequest req;req.body=body;req.query=query;return routes.at(path)(req);
}
int main(int argc,char **argv) {
    assert(argc==4);server_port=argv[1];ca_file=argv[2];
    namespace fs=std::filesystem;using namespace prospero;
    Config cfg;cfg.root_dir=argv[3];HttpServer server(0);RegisterDriveAccountRoutes(&server,cfg);
    assert(!DriveAccountConnected());
    assert(Challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")=="E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    assert(JsonExtractString("{\"name\":\"a\\u00e7\\u00e3o \\ud83d\\ude80.pkg\"}","name")=="ação 🚀.pkg");
    assert(JsonExtractString("{\"name\":\"\\ud800\"}","name").empty());
    assert(Call("POST /api/drive/auth/start").status==400);
    assert(Call("POST /api/drive/auth/config","{}").status==400);
    auto config=JsonWriter().Str("client_id","fixture.apps.googleusercontent.com").Str("client_secret","fixture-secret").Done();
    admitted=false;assert(Call("POST /api/drive/auth/config",config).status==409);admitted=true;
    assert(Call("POST /api/drive/auth/config",config).status==200);
    struct stat saved{};assert(stat(storage.c_str(),&saved)==0&&(saved.st_mode&0777)==0600);
    auto status=Call("GET /api/drive/auth/status");assert(status.body.find("fixture-secret")==std::string::npos);assert(status.extra_headers.at("Cache-Control")=="no-store");
    browser_result=-1;assert(Call("POST /api/drive/auth/start").status==502);assert(state.empty());browser_result=0;
    assert(Call("POST /api/drive/auth/start").status==200);
    assert(opened.find("code_challenge_method=S256")!=std::string::npos&&opened.find("drive.readonly")!=std::string::npos);
    assert(state.size()==64&&verifier.size()==64);
    assert(Call("GET /api/drive/auth/callback","{}",{{"state","wrong"},{"code","fixture-code"}}).status==400);
    assert(!state.empty());
    auto previous=state;assert(Call("GET /api/drive/auth/callback","{}",{{"state",previous},{"error","access_denied"}}).status==303);
    assert(!auth_error.empty()&&!DriveAccountConnected());
    assert(Call("POST /api/drive/auth/start").status==200);previous=state;
    auto response=Call("GET /api/drive/auth/callback","{}",{{"state",previous},{"code","fixture-code"}});
    assert(response.status==303&&response.extra_headers.at("Location").find("drive_account=1")!=std::string::npos);
    assert(auth_error.empty()&&DriveAccountConnected());
    assert(Call("GET /api/drive/auth/callback","{}",{{"state",previous},{"code","fixture-code"}}).status==400);
    auto list=ListAccountDrive({"root",""});assert(list.entries.size()==2&&list.entries[0].folder&&list.entries[1].name=="ação.pkg");
    assert(ListAccountDrive({"folder",""}).name=="Pasta privada");
    auto path=(fs::path(cfg.root_dir)/"download.part").string();
    long long got=0;auto progress=[](long long loaded,long long,void *p){*static_cast<long long*>(p)=loaded;};
    DownloadAccountDrive({"file",""},path,progress,&got,nullptr,nullptr);assert(got==256&&fs::file_size(path)==256);fs::remove(path);
    DownloadAccountDrive({"signed",""},path,progress,&got,nullptr,nullptr);assert(got==256&&fs::file_size(path)==256);fs::remove(path);
    for(const auto *id:{"html","short","quota","redirect"}){
        bool failed=false;try{DownloadAccountDrive({id,""},path,nullptr,nullptr,nullptr,nullptr);}catch(const std::exception &){failed=true;}
        assert(failed);fs::remove(path);
    }
    auto cancel=[](void *)->int{return 1;};bool failed=false;
    try{DownloadAccountDrive({"file",""},path,nullptr,nullptr,cancel,nullptr);}catch(const std::exception &){failed=true;}
    assert(failed&&!fs::exists(path));
    // Expired or rejected access tokens must be renewed through the token endpoint.
    expires={};assert(Token()=="fixture-token");access_token="rejected-token";expires=Clock::now()+std::chrono::hours(1);
    assert(ListAccountDrive({"folder",""}).name=="Pasta privada");assert(access_token=="fixture-token");
    status=Call("GET /api/drive/auth/status");assert(status.body.find("fixture-token")==std::string::npos);
    refresh_token="invalid";expires={};failed=false;try{Token();}catch(const std::exception &){failed=true;}
    assert(failed&&!DriveAccountConnected());
    assert(Call("POST /api/drive/auth/start").status==200);previous=state;auth_deadline=Clock::now()-std::chrono::seconds(1);
    assert(Call("GET /api/drive/auth/callback","{}",{{"state",previous},{"code","fixture-code"}}).status==400);
    assert(Call("POST /api/drive/auth/disconnect").status==200);assert(state.empty()&&verifier.empty());
    std::ifstream file(storage);std::string data((std::istreambuf_iterator<char>(file)),{});assert(JsonExtractString(data,"refresh_token").empty());
    std::cout<<"Drive account: OAuth state/PKCE, denied/expired/replayed callbacks, permissions, pagination, Unicode, renewal, streaming, cancellation, incomplete/HTML/quota/redirect rejection passed\n";
}
