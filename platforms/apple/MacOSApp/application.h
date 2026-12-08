#ifndef WEFTEXT_MACOS_APPLICATION_H
#define WEFTEXT_MACOS_APPLICATION_H

#include <stdbool.h>
#include "../Sources/CWeftextAppleLocalHost/include/weftext_apple_local_host_v1.h"

/* The AppKit owner lends its App Sandbox Application Support descriptor.
 * A successful open owns a lease over an existing settled profile. */
void *weftext_macos_application_open_v1(int support);

/* Borrow a live owner until the Swift adapter retains the existing binding. */
WeftextAppleLocalHostBindingV1 weftext_macos_application_binding_v1(const void *owner);

/* Serialize close with binding. Success consumes the owner. Failure keeps it. */
bool weftext_macos_application_close_v1(void *owner);

#ifdef WEFTEXT_MACOS_APP_QUALIFICATION
#include <sys/file.h>

static inline int weftext_macos_qualification_try_lock(int fd) {
    return flock(fd, LOCK_EX | LOCK_NB);
}
#endif

#endif
