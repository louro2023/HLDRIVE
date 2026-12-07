#pragma once
#include <functional>
#include <string>
namespace prospero {
// Returns only after a definitive installer result. Caller retains the source-file lease.
void InstallLocalPackage(const std::string &, const std::function<void(const std::string &,long long,long long)> &);
bool HasPackageHeader(const std::string &);
}
