#define PROSPEROMGR_PS5
#include "../source/backend/src/pkg_install.cpp"
#include <cassert>
#include <filesystem>
#include <fstream>
#include <iostream>
namespace {
int initialize_result=0,submit_result=0,install_error=0,initializations=0;
uint64_t auth=1234,submitted_auth=0;
std::string submitted_uri;
bool missing=false;
int Initialize(){++initializations;return initialize_result;}
int Terminate(){return 0;}
int Submit(prospero::PackageMetadata *metadata,prospero::PackageInfo *info,prospero::PlayGo *) {
    submitted_uri=metadata->uri;submitted_auth=auth;std::strcpy(info->content_id,"fixture-content-id");return submit_result;
}
int Status(const char *id,prospero::InstallStatus *result) {
    assert(std::string(id)=="fixture-content-id");std::strcpy(result->status,"completed");result->copied=result->total=256;result->error.code=install_error;return 0;
}
}
int kernel_dynlib_handle(int,const char *,uint32_t *handle){*handle=1;return 0;}
uintptr_t kernel_dynlib_dlsym(int,uint32_t,const char *name) {
    if(missing)return 0;
    if(std::string(name)=="sceAppInstUtilInitialize")return reinterpret_cast<uintptr_t>(Initialize);
    if(std::string(name)=="sceAppInstUtilTerminate")return reinterpret_cast<uintptr_t>(Terminate);
    if(std::string(name)=="sceAppInstUtilInstallByPackage")return reinterpret_cast<uintptr_t>(Submit);
    if(std::string(name)=="sceAppInstUtilGetInstallStatus")return reinterpret_cast<uintptr_t>(Status);
    return 0;
}
uint32_t kernel_get_fw_version(){return 0x13600000;}
uint64_t kernel_get_ucred_authid(int){return auth;}
int kernel_set_ucred_authid(int,uint64_t value){auth=value;return 0;}
int main() {
    namespace fs=std::filesystem;using namespace prospero;
    fs::create_directory("/data");char temp[]="/data/hldrive-pkg-XXXXXX";assert(mkdtemp(temp));auto path=std::string(temp)+"/fixture.pkg";
    auto write=[&](const char *magic,size_t size){std::ofstream file(path,std::ios::binary);std::string data(size,'\0');data.replace(0,4,magic);file<<data;};
    auto progress=[](const std::string &phase,long long loaded,long long total){assert(phase=="completed"&&loaded==256&&total==256);};
    auto fails=[&](){bool failed=false;try{InstallLocalPackage(path,progress);}catch(const std::exception &){failed=true;}assert(failed);assert(auth==1234);};
    write("HTML",256);assert(!HasPackageHeader(path));fails();assert(initializations==0);
    write("\x7f" "CNT",128);assert(!HasPackageHeader(path));
    for(const auto *magic:{"\x7f" "CNT","\x7f" "FIH","\x7f" "LIH"}){write(magic,256);assert(HasPackageHeader(path));}
    auto link=std::string(temp)+"/link.pkg";fs::create_symlink(path,link);assert(!HasPackageHeader(link));fs::remove(link);
    missing=true;fails();missing=false;
    initialize_result=-1;fails();initialize_result=0;
    submit_result=-2;fails();submit_result=0;
    install_error=-3;fails();install_error=0;
    InstallLocalPackage(path,progress);assert(auth==1234&&submitted_auth==0x4801000000000013ULL);
    assert(submitted_uri=="/user"+path&&fs::exists(path));fs::remove(path);fs::remove(temp);
    std::cout<<"PKG installer: header, symlink, missing exports, service/submit/status errors, own credential restoration and /data mapping passed\n";
}
