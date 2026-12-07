#include "pkg_install.hpp"
#include <array>
#include <chrono>
#include <cstring>
#include <cstdio>
#include <fcntl.h>
#include <stdexcept>
#include <sys/stat.h>
#include <thread>
#include <unistd.h>
#ifdef PROSPEROMGR_PS5
#include <dlfcn.h>
#include <ps5/kernel.h>
#endif
namespace prospero {
bool HasPackageHeader(const std::string &path) {
    int fd=open(path.c_str(),O_RDONLY|O_NOFOLLOW);
    if(fd<0)return false;
    struct stat st{};std::array<unsigned char,256> header{};
    bool ok=fstat(fd,&st)==0&&S_ISREG(st.st_mode)&&st.st_size>=256&&pread(fd,header.data(),header.size(),0)==static_cast<ssize_t>(header.size());
    close(fd);
    return ok&&header[0]==0x7f&&(!std::memcmp(header.data()+1,"CNT",3)||!std::memcmp(header.data()+1,"FIH",3)||!std::memcmp(header.data()+1,"LIH",3));
}
#ifdef PROSPEROMGR_PS5
namespace {
// libSceAppInstUtil ABI used by PS5 homebrew installers. Missing exports fail before submission.
struct PackageMetadata {const char *uri,*extra_uri,*scenario,*content_id,*name,*icon;uint64_t reserved[8];};
struct PackageInfo {char content_id[48];int type,platform;};
struct PlayGo {char reserved[0x2700];};
struct InstallStatus {
    char status[16],source[8];uint32_t remaining;
    uint64_t copied,first_chunk,total;uint32_t promote;
    struct {int32_t code,version;char text[512],type[9];} error;
    int32_t percent;bool copy_only;char reserved[256];
};
void *Symbol(const char *name) {
    auto symbol=dlsym(RTLD_DEFAULT,name);uint32_t handle=0;
    if(!symbol&&kernel_dynlib_handle(-1,"libSceAppInstUtil.sprx",&handle)==0)
        symbol=reinterpret_cast<void*>(kernel_dynlib_dlsym(-1,handle,name));
    return symbol;
}
std::string Failure(const char *action,int code){char text[128];std::snprintf(text,sizeof(text),"%s: 0x%08x",action,static_cast<unsigned>(code));return text;}
}
#endif
void InstallLocalPackage(const std::string &path,const std::function<void(const std::string &,long long,long long)> &progress) {
    if(!HasPackageHeader(path))throw std::runtime_error("Arquivo nao possui cabecalho PKG valido ou esta incompleto.");
#ifdef PROSPEROMGR_PS5
    auto initialize=reinterpret_cast<int(*)(void)>(Symbol("sceAppInstUtilInitialize"));
    auto terminate=reinterpret_cast<int(*)(void)>(Symbol("sceAppInstUtilTerminate"));
    auto install=reinterpret_cast<int(*)(PackageMetadata*,PackageInfo*,PlayGo*)>(Symbol("sceAppInstUtilInstallByPackage"));
    auto status=reinterpret_cast<int(*)(const char*,InstallStatus*)>(Symbol("sceAppInstUtilGetInstallStatus"));
    if(!initialize||!terminate||!install||!status)throw std::runtime_error("Instalador PKG indisponivel neste firmware.");
    int rc=initialize();if(rc)throw std::runtime_error(Failure("AppInstUtilInitialize",rc));
    struct Service {int(*stop)();~Service(){stop();}} service{terminate};
    std::string uri=path.rfind("/data/",0)==0?"/user"+path:path;
    std::string name=path.substr(path.find_last_of('/')+1);
    PackageMetadata metadata{uri.c_str(),"","","",name.c_str(),"",{}};PackageInfo info{};PlayGo playgo{};
    // Older firmwares expect ShellCore credentials. Only our own process is changed, then restored.
    unsigned fw=static_cast<unsigned>(kernel_get_fw_version())>>24;
    uint64_t original=kernel_get_ucred_authid(-1);
    uint64_t requested=((fw>>4)*10+(fw&15))<11?0x3800000000000010ULL:0x4801000000000013ULL;
    if(!original||kernel_set_ucred_authid(-1,requested)!=0)throw std::runtime_error("Nao foi possivel preparar as permissoes do instalador.");
    rc=install(&metadata,&info,&playgo);
    int restored=kernel_set_ucred_authid(-1,original);
    if(rc)throw std::runtime_error(Failure("InstallByPackage",rc));
    // Once accepted the source must stay protected, even if credential restoration failed.
    if(restored)progress("unknown",0,0);
    std::string content_id(info.content_id,strnlen(info.content_id,sizeof(info.content_id)));
    unsigned silent=0;
    for(;;) {
        InstallStatus result{};
        rc=content_id.empty()?-1:status(content_id.c_str(),&result);
        std::string phase(result.status,strnlen(result.status,sizeof(result.status)));
        if(rc||phase.empty()||phase=="none") {
            if(++silent>=20)progress("unknown",0,0);
        } else {
            silent=0;
            if(result.error.code||phase=="error")throw std::runtime_error(Failure("Instalacao PKG",result.error.code));
            progress(phase,static_cast<long long>(result.copied),static_cast<long long>(result.total));
            if(phase=="completed")return;
        }
        std::this_thread::sleep_for(std::chrono::seconds(3));
    }
#else
    (void)progress;
    throw std::runtime_error("Instalacao PKG disponivel somente no PS5.");
#endif
}
}
