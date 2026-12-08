#ifndef WEFTEXT_IOS_SETTLED_PROFILE_PROBE_H
#define WEFTEXT_IOS_SETTLED_PROFILE_PROBE_H

#include <stdbool.h>
#include "../Sources/CWeftextAppleLocalHost/include/weftext_apple_local_host_v1.h"
#include "link_probe.h"

void *weftext_apple_settled_probe_open_v1(int support, uint8_t *diagnostic, size_t capacity);
WeftextAppleLocalHostBindingV1 weftext_apple_settled_probe_binding_v1(const void *fixture);
bool weftext_apple_settled_probe_close_v1(void *fixture);

#endif
