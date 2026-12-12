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

#ifdef WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION
void *weftext_apple_application_open_private_author_v1(int support, const char *operation);
bool weftext_apple_application_prepare_author_close_v1(
    const void *owner, const void *surface, const uint8_t *input, size_t length,
    void *context, WeftextAppleHostReplyV1 reply);
bool weftext_apple_application_retire_author_v1(const void *owner, const void *surface);
#endif

#endif
