#define _XOPEN_SOURCE 700
#include <gtk/gtk.h>
#include <webkit/webkit.h>
#include <stdlib.h>
#include <unistd.h>
#include <string.h>

#include "frame.h"
#include "owner.h"
#ifdef WF_GTK_VIEWER_QUALIFICATION
#include "qualify.h"
#endif

typedef struct {
    GMainLoop *loop;
    WebKitWebView *view;
    GtkWindow *window;
    WfGtkOwner *owner;
    const gchar *nonce;
    GVariant *bound_frame;
    guint pending;
    GMutex reply_lock;
    gsize reply_bytes;
    gboolean started;
    gboolean committed;
    gboolean replied;
    gboolean closing;
    gboolean failed;
#ifdef WF_GTK_VIEWER_QUALIFICATION
    const gchar *outside;
    const gchar *outside_root;
    const gchar *source_sha256;
    const gchar *marker;
    GCancellable *cancel;
    gboolean probing;
    gchar *qualified_owner;
    gboolean foreign_rejected;
#endif
} Viewer;

typedef struct {
    Viewer *viewer;
    GVariant *frame;
    WebKitUserMessage *message;
    GBytes *reply;
    gboolean excluded;
} Pending;

static gchar *string(WfGtkBytes bytes)
{
    return g_strndup((const gchar *)bytes.data, bytes.len);
}

static void stop_when_drained(Viewer *viewer)
{
#ifdef WF_GTK_VIEWER_QUALIFICATION
    if (viewer->closing && viewer->probing) {
        g_cancellable_cancel(viewer->cancel);
        return;
    }
#endif
    if (viewer->closing && !viewer->pending)
        g_main_loop_quit(viewer->loop);
}

static void fail_view(Viewer *viewer, const gchar *reason)
{
    g_printerr("Controlled GTK viewer stopped: %s\n", reason);
    viewer->failed = TRUE;
    viewer->closing = TRUE;
    stop_when_drained(viewer);
}

static gboolean close_view(GtkWindow *window, gpointer opaque)
{
    Viewer *viewer = opaque;
    viewer->closing = TRUE;
    gtk_widget_set_sensitive(GTK_WIDGET(window), FALSE);
    stop_when_drained(viewer);
    return TRUE;
}

static gboolean exact_frame(Viewer *viewer, GVariant *packet)
{
    guint64 page, frame;
    gboolean main;
    const gchar *uri, *epoch, *nonce;
    g_variant_get(packet, "(ttb&s&s&s)", &page, &frame, &main, &uri, &epoch, &nonce);
    return main && frame && page == webkit_web_view_get_page_id(viewer->view) &&
           !g_strcmp0(uri, WF_ENTRY) && !g_strcmp0(nonce, viewer->nonce) && g_uuid_string_is_valid(epoch);
}

static void rejected(WebKitUserMessage *message)
{
    webkit_user_message_send_reply(message, webkit_user_message_new("wf-gtk-rejected", NULL));
}

static void deliver(gpointer opaque)
{
    Pending *pending = opaque;
    Viewer *viewer = pending->viewer;
    if (!viewer->closing && viewer->committed && viewer->bound_frame &&
        g_variant_equal(pending->frame, viewer->bound_frame)) {
        if (pending->reply) {
            GVariant *bytes = g_variant_new_from_bytes(G_VARIANT_TYPE("ay"), pending->reply, TRUE);
            webkit_user_message_send_reply(pending->message, webkit_user_message_new("wf-gtk-reply", bytes));
            viewer->replied = TRUE;
        } else if (pending->excluded) {
            webkit_user_message_send_reply(pending->message, webkit_user_message_new("wf-gtk-read-only", NULL));
        } else {
            rejected(pending->message);
        }
    } else {
        rejected(pending->message);
    }
    if (pending->reply) {
        g_mutex_lock(&viewer->reply_lock);
        viewer->reply_bytes -= g_bytes_get_size(pending->reply);
        g_mutex_unlock(&viewer->reply_lock);
        g_bytes_unref(pending->reply);
    }
    g_variant_unref(pending->frame);
    g_object_unref(pending->message);
    g_free(pending);
    --viewer->pending;
    stop_when_drained(viewer);
}

static void reply_on_runtime(void *opaque, int ok, WfGtkBytes reply)
{
    Pending *pending = opaque;
    Viewer *viewer = pending->viewer;
    if (ok) {
        g_mutex_lock(&viewer->reply_lock);
        if (reply.len && reply.len <= WF_REPLY_BYTES - viewer->reply_bytes) {
            pending->reply = g_bytes_new(reply.data, reply.len);
            viewer->reply_bytes += reply.len;
        }
        g_mutex_unlock(&viewer->reply_lock);
    }
    g_idle_add_once(deliver, pending);
}

static gboolean message(WebKitWebView *view, WebKitUserMessage *event, gpointer opaque)
{
    Viewer *viewer = opaque;
    GVariant *parameters = webkit_user_message_get_parameters(event);
    const gchar *name = webkit_user_message_get_name(event);
    if (viewer->closing || view != viewer->view || !parameters) {
        rejected(event);
        return TRUE;
    }
    if (!strcmp(name, "wf-gtk-bound") && g_variant_is_of_type(parameters, G_VARIANT_TYPE(WF_FRAME)) &&
        exact_frame(viewer, parameters) && !viewer->bound_frame) {
        viewer->bound_frame = g_variant_ref(parameters);
        webkit_user_message_send_reply(event, webkit_user_message_new("wf-gtk-bound", NULL));
        return TRUE;
    }
    if (strcmp(name, "wf-gtk-call") || !viewer->committed || !viewer->bound_frame ||
        viewer->pending >= WF_REQUESTS || !g_variant_is_of_type(parameters, G_VARIANT_TYPE(WF_CALL))) {
        rejected(event);
        return TRUE;
    }
    g_autoptr(GVariant) frame = g_variant_get_child_value(parameters, 0);
    g_autoptr(GVariant) wire = g_variant_get_child_value(parameters, 1);
    gsize length = 0;
    const void *bytes = g_variant_get_fixed_array(wire, &length, 1);
    if (!g_variant_equal(viewer->bound_frame, frame) || !bytes || !length || length > WF_INPUT_BYTES) {
        rejected(event);
        return TRUE;
    }
    Pending *pending = g_new0(Pending, 1);
    *pending = (Pending){ .viewer = viewer, .frame = g_variant_ref(frame), .message = g_object_ref(event) };
    ++viewer->pending;
    int submitted = wf_gtk_owner_submit(viewer->owner, bytes, length, reply_on_runtime, pending);
    if (submitted != 1) {
        pending->excluded = submitted == 2;
        deliver(pending);
    }
    return TRUE;
}

static void serve_asset(WebKitURISchemeRequest *request, gpointer opaque)
{
    Viewer *viewer = opaque;
    const gchar *uri = webkit_uri_scheme_request_get_uri(request);
    const gchar *path = webkit_uri_scheme_request_get_path(request);
    WfGtkBytes bytes, media_type;
    if (viewer->closing || webkit_uri_scheme_request_get_web_view(request) != viewer->view ||
        g_strcmp0(webkit_uri_scheme_request_get_http_method(request), "GET") ||
        !uri || !path || !g_str_has_prefix(uri, WF_ORIGIN "/") || strcmp(uri + strlen(WF_ORIGIN), path) ||
        !wf_gtk_owner_asset(viewer->owner, path, &bytes, &media_type)) {
        g_autoptr(GError) error = g_error_new_literal(G_IO_ERROR, G_IO_ERROR_PERMISSION_DENIED, "invalid bundled resource");
        webkit_uri_scheme_request_finish_error(request, error);
        return;
    }
    g_autofree gchar *csp = string(wf_gtk_owner_csp());
    g_autofree gchar *mime = string(media_type);
    g_autoptr(GInputStream) stream = g_memory_input_stream_new_from_data(bytes.data, (gssize)bytes.len, NULL);
    g_autoptr(WebKitURISchemeResponse) response = webkit_uri_scheme_response_new(stream, (gint64)bytes.len);
    SoupMessageHeaders *headers = soup_message_headers_new(SOUP_MESSAGE_HEADERS_RESPONSE);
    soup_message_headers_append(headers, "Content-Security-Policy", csp);
    soup_message_headers_append(headers, "X-Content-Type-Options", "nosniff");
    soup_message_headers_append(headers, "Cache-Control", "no-store");
    webkit_uri_scheme_response_set_http_headers(response, headers);
    webkit_uri_scheme_response_set_content_type(response, mime);
    webkit_uri_scheme_response_set_status(response, 200, NULL);
    webkit_uri_scheme_request_finish_with_response(request, response);
}

#ifdef WF_GTK_VIEWER_QUALIFICATION
static void qualification_application(const gchar *owner_id, gpointer opaque)
{
    Viewer *viewer = opaque;
    viewer->probing = FALSE;
    if (viewer->closing) {
        stop_when_drained(viewer);
    } else if (!owner_id) {
        fail_view(viewer, "the original bundled projection was unconfirmed");
    } else {
        viewer->qualified_owner = g_strdup(owner_id);
        webkit_web_view_evaluate_javascript(viewer->view,
            "window.location.assign('" WF_FOREIGN_CONTROL "');", -1,
            NULL, "weftext-bundle://app/gtk-qualification", NULL, NULL, NULL);
    }
}

static void qualification_foreign(gpointer opaque)
{
    Viewer *viewer = opaque;
    if (viewer->closing)
        return;
    if (g_strcmp0(webkit_web_view_get_uri(viewer->view), WF_ENTRY)) {
        fail_view(viewer, "the external navigation replaced the original document");
        return;
    }
    viewer->foreign_rejected = TRUE;
    close_view(viewer->window, viewer);
}
#endif

static gboolean policy(WebKitWebView *view, WebKitPolicyDecision *decision,
                       WebKitPolicyDecisionType kind, gpointer opaque)
{
    Viewer *viewer = opaque;
    if (view == viewer->view && !viewer->closing) {
        if (kind == WEBKIT_POLICY_DECISION_TYPE_RESPONSE)
            return FALSE;
        if (kind == WEBKIT_POLICY_DECISION_TYPE_NAVIGATION_ACTION) {
            WebKitNavigationAction *action = webkit_navigation_policy_decision_get_navigation_action(
                WEBKIT_NAVIGATION_POLICY_DECISION(decision));
            const gchar *uri = webkit_uri_request_get_uri(webkit_navigation_action_get_request(action));
            if (!viewer->started && !g_strcmp0(uri, WF_ENTRY))
                return FALSE;
#ifdef WF_GTK_VIEWER_QUALIFICATION
            if (viewer->qualified_owner && !g_strcmp0(uri, WF_FOREIGN_CONTROL))
                g_idle_add_once(qualification_foreign, viewer);
#endif
        }
    }
    webkit_policy_decision_ignore(decision);
    return TRUE;
}

static void loading(WebKitWebView *view, WebKitLoadEvent event, gpointer opaque)
{
    Viewer *viewer = opaque;
    if (event == WEBKIT_LOAD_STARTED) {
        if (viewer->started) {
            fail_view(viewer, "unrequested document replacement");
            return;
        }
        viewer->started = TRUE;
    }
    if (event == WEBKIT_LOAD_COMMITTED) {
        if (viewer->committed || g_strcmp0(webkit_web_view_get_uri(view), WF_ENTRY)) {
            fail_view(viewer, "unexpected document commit");
            return;
        }
        viewer->committed = TRUE;
    }
#ifdef WF_GTK_VIEWER_QUALIFICATION
    if (event == WEBKIT_LOAD_FINISHED && viewer->committed && !viewer->closing &&
        !viewer->probing && !viewer->qualified_owner) {
        viewer->probing = TRUE;
        wf_qualify_view(view, viewer->outside, viewer->outside_root, viewer->source_sha256,
                        viewer->marker, viewer->cancel, qualification_application, viewer);
    }
#endif
}

static gboolean load_failed(WebKitWebView *view, WebKitLoadEvent event, const gchar *uri, GError *error, gpointer data)
{
    (void)view;
    (void)event;
    (void)uri;
    fail_view(data, error->message);
    return TRUE;
}

static void web_terminated(WebKitWebView *view, WebKitWebProcessTerminationReason reason, gpointer data)
{
    (void)view;
    (void)reason;
    fail_view(data, "the original WebProcess terminated");
}

static gboolean check_binding(gpointer opaque)
{
    Viewer *viewer = opaque;
    if (!viewer->closing && (!viewer->committed || !viewer->bound_frame || !viewer->replied))
        fail_view(viewer, "the sandboxed main document did not receive an App reply");
#ifdef WF_GTK_VIEWER_QUALIFICATION
    if (!viewer->closing && !viewer->foreign_rejected)
        fail_view(viewer, "the bundled viewer qualification did not finish");
#endif
    return G_SOURCE_REMOVE;
}

int main(int argc, char **argv)
{
#ifdef WF_GTK_VIEWER_QUALIFICATION
    if (argc != 9 || !g_path_is_absolute(argv[6]) || strlen(argv[7]) != 64 ||
        strspn(argv[7], "0123456789abcdef") != 64 || !*argv[8] ||
        geteuid() == 0 || g_getenv("WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS"))
        return 2;
#else
    if (argc != 6 || geteuid() == 0 || g_getenv("WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS")) {
        g_printerr("Usage: weftext-gtk-viewer PROFILE ENROLLMENT BROKER_POLICY NOTE LIBRARY_ROOT\n");
        return 2;
    }
#endif
    /* WebKitGTK 2.52 can dereference an unresolved home when it checks an
     * added sandbox path. Validate its actual GLib input before opening Core. */
    const gchar *home = g_get_home_dir();
    g_autofree gchar *resolved_home = home && g_path_is_absolute(home) ? realpath(home, NULL) : NULL;
    if (!resolved_home || !g_file_test(resolved_home, G_FILE_TEST_IS_DIR)) {
        g_printerr("The GTK viewer requires an existing absolute home directory.\n");
        return 2;
    }
    g_autofree gchar *executable = g_file_read_link("/proc/self/exe", NULL);
    if (!executable)
        return 2;
    g_autofree gchar *directory = g_path_get_dirname(executable);
    g_autofree gchar *extensions = g_build_filename(directory, "web-process-extensions", NULL);
    g_autofree gchar *host_mount = g_file_read_link("/proc/self/ns/mnt", NULL);
    if (!host_mount || !g_file_test(extensions, G_FILE_TEST_IS_DIR) || !gtk_init_check())
        return 2;
    WfGtkOwner *owner = wf_gtk_owner_open(argv[1], argv[2], argv[3], argv[4], argv[5]);
    if (!owner)
        return 3;
    g_autofree gchar *handshake = string(wf_gtk_owner_handshake(owner));
    g_autofree gchar *nonce = g_uuid_string_random();
    g_autoptr(GMainLoop) loop = g_main_loop_new(NULL, FALSE);
    Viewer viewer = { .loop = loop, .owner = owner, .nonce = nonce };
#ifdef WF_GTK_VIEWER_QUALIFICATION
    g_autoptr(GCancellable) cancel = g_cancellable_new();
    g_autofree gchar *outside_root = g_path_get_dirname(argv[6]);
    viewer.outside = argv[6];
    viewer.outside_root = outside_root;
    viewer.source_sha256 = argv[7];
    viewer.marker = argv[8];
    viewer.cancel = cancel;
#endif
    g_mutex_init(&viewer.reply_lock);

    g_autoptr(WebKitWebContext) context = webkit_web_context_new();
    webkit_web_context_set_web_process_extensions_directory(context, extensions);
    webkit_web_context_set_web_process_extensions_initialization_user_data(
        context, g_variant_new("(sssu)", nonce, handshake, host_mount, (guint)geteuid()));
    webkit_web_context_add_path_to_sandbox(context, extensions, TRUE);
    WebKitSecurityManager *security = webkit_web_context_get_security_manager(context);
    webkit_security_manager_register_uri_scheme_as_secure(security, WF_SCHEME);
    webkit_security_manager_register_uri_scheme_as_cors_enabled(security, WF_SCHEME);
    webkit_web_context_register_uri_scheme(context, WF_SCHEME, serve_asset, &viewer, NULL);
    g_autoptr(WebKitNetworkSession) session = webkit_network_session_new_ephemeral();
    viewer.view = g_object_new(WEBKIT_TYPE_WEB_VIEW, "web-context", context, "network-session", session, NULL);
    webkit_settings_set_javascript_can_open_windows_automatically(webkit_web_view_get_settings(viewer.view), FALSE);
    g_signal_connect(viewer.view, "user-message-received", G_CALLBACK(message), &viewer);
    g_signal_connect(viewer.view, "decide-policy", G_CALLBACK(policy), &viewer);
    g_signal_connect(viewer.view, "load-changed", G_CALLBACK(loading), &viewer);
    g_signal_connect(viewer.view, "load-failed", G_CALLBACK(load_failed), &viewer);
    g_signal_connect(viewer.view, "web-process-terminated", G_CALLBACK(web_terminated), &viewer);
    viewer.window = GTK_WINDOW(gtk_window_new());
    gtk_window_set_title(viewer.window, "Weftext");
    gtk_window_set_default_size(viewer.window, 1200, 790);
    gtk_window_set_child(viewer.window, GTK_WIDGET(viewer.view));
    g_signal_connect(viewer.window, "close-request", G_CALLBACK(close_view), &viewer);
    gtk_window_present(viewer.window);
    GSource *binding_deadline = g_timeout_source_new_seconds(30);
    g_source_set_callback(binding_deadline, check_binding, &viewer, NULL);
    g_source_attach(binding_deadline, NULL);
    webkit_web_view_load_uri(viewer.view, WF_ENTRY);
    if (!viewer.closing)
        g_main_loop_run(loop);
    g_source_destroy(binding_deadline);
    g_source_unref(binding_deadline);
    g_signal_handlers_disconnect_by_data(viewer.view, &viewer);
    g_signal_handlers_disconnect_by_data(viewer.window, &viewer);
    gtk_window_destroy(viewer.window);
    g_clear_pointer(&viewer.bound_frame, g_variant_unref);
    g_mutex_clear(&viewer.reply_lock);
    int drained = wf_gtk_owner_close(owner);
#ifdef WF_GTK_VIEWER_QUALIFICATION
    g_autofree gchar *qualified_owner = viewer.qualified_owner;
    if (!viewer.failed && drained && qualified_owner && viewer.foreign_rejected) {
        g_print("{\"ownerId\":\"%s\",\"bundledProjection\":true,\"exactOpenedSource\":true,\"brokerRender\":true,"
                "\"nativeWriteRejected\":true,\"outsideRootRejected\":true,"
                "\"foreignNavigationRejected\":true,\"coreDrained\":true}\n", qualified_owner);
    } else {
        return 4;
    }
#endif
    return viewer.failed || !drained ? 4 : 0;
}
