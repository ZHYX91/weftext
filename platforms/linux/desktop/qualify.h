#pragma once

#include <webkit/webkit.h>

#define WF_FOREIGN_CONTROL "https://weftext-qualification.invalid/"

typedef void (*WfQualificationDone)(const gchar *owner_id, gpointer data);

void wf_qualify_view(WebKitWebView *view, const gchar *outside, const gchar *outside_root,
                    const gchar *source_sha256, const gchar *marker,
                    GCancellable *cancel, WfQualificationDone done, gpointer data);
