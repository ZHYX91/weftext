#pragma once

#define WF_SCHEME "weftext-bundle"
#define WF_ORIGIN WF_SCHEME "://app"
#define WF_ENTRY WF_ORIGIN "/index.html"
#define WF_FRAME "(ttbsss)"
#define WF_CALL "(" WF_FRAME "ay)"
#define WF_INPUT_BYTES (96u * 1024u * 1024u)
#define WF_REPLY_BYTES (256u * 1024u * 1024u)
#define WF_AUTHOR_BYTES (16u * 1024u)
#define WF_REQUESTS 8u
