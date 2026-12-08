#ifndef WEFTEXT_APPLE_APPLICATION_H
#define WEFTEXT_APPLE_APPLICATION_H

#include <stdbool.h>
#include "../Sources/CWeftextAppleLocalHost/include/weftext_apple_local_host_v1.h"

/* The native app lends its OS-authorized Application Support descriptor. */
void *weftext_apple_application_open_v1(int support);

/* Borrow a live owner until the Swift adapter retains the original binding. */
WeftextAppleLocalHostBindingV1 weftext_apple_application_binding_v1(const void *owner);

/* Serialize close with binding. Success consumes the original owner. */
bool weftext_apple_application_close_v1(void *owner);

#endif
