#ifndef WEFTEXT_MACOS_APPLICATION_H
#define WEFTEXT_MACOS_APPLICATION_H

#include "../Application/application.h"

#ifdef WEFTEXT_MACOS_APP_QUALIFICATION
#include <sys/file.h>

static inline int weftext_macos_qualification_try_lock(int fd) {
    return flock(fd, LOCK_EX | LOCK_NB);
}
#endif

#endif
