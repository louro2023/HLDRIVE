#pragma once
#include <stdint.h>
int kernel_dynlib_handle(int, const char *, uint32_t *);
uintptr_t kernel_dynlib_resolve(int, uint32_t, const char *);
uintptr_t kernel_dynlib_dlsym(int, uint32_t, const char *);
uint32_t kernel_get_fw_version(void);
uint64_t kernel_get_ucred_authid(int);
int kernel_set_ucred_authid(int, uint64_t);
