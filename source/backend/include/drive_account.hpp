#pragma once
#include "drive_parser.hpp"
#include "ps5_http_bridge.h"
#include <string>
namespace prospero {
class HttpServer;
struct Config;
void RegisterDriveAccountRoutes(HttpServer *, const Config &);
bool DriveAccountConnected();
hldrive::DriveListing ListAccountDrive(const hldrive::DriveRef &);
void DownloadAccountDrive(const hldrive::DriveRef &, const std::string &,
    prosperomgr_ps5_http_progress_fn, void *, prosperomgr_ps5_http_cancel_fn, void *);
}
