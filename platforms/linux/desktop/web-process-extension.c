#include <gmodule.h>
#include <webkit/webkit-web-process-extension.h>
#include <string.h>
#include <unistd.h>

#include "frame.h"

typedef struct {
    gatomicrefcount refs;
    GWeakRef frame;
    GWeakRef page;
    GVariant *identity;
} Surface;

typedef struct {
    GWeakRef frame;
    GVariant *identity;
    JSCValue *resolve;
    JSCValue *reject;
    gboolean author;
} Delivery;

typedef struct {
    Surface *surface;
    GBytes *wire;
    gboolean author;
} Submission;

typedef struct {
    GWeakRef frame;
    JSCValue *receive;
} AuthorEvents;

static gchar *host_nonce;
static gchar *local_contract;

static gboolean current(WebKitWebPage *page, WebKitFrame *frame, GVariant *identity)
{
    if (!frame || !webkit_frame_is_main_frame(frame) || g_strcmp0(webkit_frame_get_uri(frame), WF_ENTRY))
        return FALSE;
    GVariant *installed = g_object_get_data(G_OBJECT(page), "wf-gtk-current-frame");
    return installed && g_variant_equal(installed, identity);
}

static Surface *surface_ref(Surface *surface)
{
    g_atomic_ref_count_inc(&surface->refs);
    return surface;
}

static void surface_unref(gpointer opaque)
{
    Surface *surface = opaque;
    if (!g_atomic_ref_count_dec(&surface->refs))
        return;
    g_weak_ref_clear(&surface->frame);
    g_weak_ref_clear(&surface->page);
    g_variant_unref(surface->identity);
    g_free(surface);
}

G_DEFINE_AUTOPTR_CLEANUP_FUNC(Surface, surface_unref)

static void complete_value(JSCValue *function, JSCValue *argument)
{
    g_autoptr(JSCValue) result = jsc_value_function_callv(function, 1, &argument);
    (void)result;
}

static void complete(JSCValue *function, const gchar *text)
{
    g_autoptr(JSCValue) argument = jsc_value_new_string(jsc_value_get_context(function), text);
    complete_value(function, argument);
}

static gboolean valid_author_wire(const gchar *bytes, gsize length)
{
    return bytes && length && length <= WF_AUTHOR_BYTES && g_utf8_validate(bytes, (gssize)length, NULL);
}

static JSCValue *author_json(JSCContext *context, GVariant *wire)
{
    if (!wire || !g_variant_is_of_type(wire, G_VARIANT_TYPE("ay")))
        return NULL;
    gsize length = 0;
    const gchar *bytes = g_variant_get_fixed_array(wire, &length, 1);
    if (!valid_author_wire(bytes, length))
        return NULL;
    g_autofree gchar *json = g_strndup(bytes, length);
    return jsc_value_new_from_json(context, json);
}

static void reply_arrived(GObject *source, GAsyncResult *result, gpointer opaque)
{
    Delivery *delivery = opaque;
    g_autoptr(WebKitFrame) frame = g_weak_ref_get(&delivery->frame);
    g_autoptr(GError) error = NULL;
    g_autoptr(WebKitUserMessage) reply =
        webkit_web_page_send_message_to_view_finish(WEBKIT_WEB_PAGE(source), result, &error);
    if (current(WEBKIT_WEB_PAGE(source), frame, delivery->identity)) {
        GVariant *wire = reply ? webkit_user_message_get_parameters(reply) : NULL;
        const gchar *name = reply ? webkit_user_message_get_name(reply) : NULL;
        if (delivery->author && !g_strcmp0(name, "wf-gtk-reply")) {
            JSCContext *context = jsc_value_get_context(delivery->resolve);
            g_autoptr(JSCValue) value = wire ? author_json(context, wire) : jsc_value_new_null(context);
            if (value && !jsc_value_is_undefined(value)) {
                complete_value(delivery->resolve, value);
            } else {
                complete(delivery->reject, "nativeLocalResultUnknown");
            }
        } else if (!delivery->author && !g_strcmp0(name, "wf-gtk-reply") &&
            wire && g_variant_is_of_type(wire, G_VARIANT_TYPE("ay"))) {
            gsize length = 0;
            const guint8 *bytes = g_variant_get_fixed_array(wire, &length, 1);
            if (bytes && length && length <= WF_REPLY_BYTES) {
                g_autofree gchar *encoded = g_base64_encode(bytes, length);
                complete(delivery->resolve, encoded);
            } else {
                complete(delivery->reject, "nativeLocalResultUnknown");
            }
        } else if (!g_strcmp0(name, "wf-gtk-read-only") && !wire) {
            complete(delivery->reject, "nativeLocalReadOnly");
        } else if (!delivery->author && !g_strcmp0(name, "wf-gtk-not-submitted") && !wire) {
            complete(delivery->reject, "nativeLocalNotSubmitted");
        } else {
            complete(delivery->reject, "nativeLocalResultUnknown");
        }
    }
    g_weak_ref_clear(&delivery->frame);
    g_variant_unref(delivery->identity);
    g_object_unref(delivery->resolve);
    g_object_unref(delivery->reject);
    g_free(delivery);
}

static void execute(JSCValue *resolve, JSCValue *reject, gpointer opaque)
{
    Submission *submission = opaque;
    Surface *surface = submission->surface;
    g_autoptr(WebKitFrame) frame = g_weak_ref_get(&surface->frame);
    g_autoptr(WebKitWebPage) page = g_weak_ref_get(&surface->page);
    if (!page || !submission->wire || !current(page, frame, surface->identity)) {
        complete(reject, "nativeLocalUnavailable");
        return;
    }
    GVariant *original = g_variant_new_from_bytes(G_VARIANT_TYPE("ay"), submission->wire, TRUE);
    GVariant *call = g_variant_new("(@" WF_FRAME "@ay)", g_variant_ref(surface->identity), original);
    WebKitUserMessage *request = webkit_user_message_new(submission->author ? "wf-gtk-author" : "wf-gtk-call", call);
    Delivery *delivery = g_new0(Delivery, 1);
    g_weak_ref_init(&delivery->frame, frame);
    delivery->identity = g_variant_ref(surface->identity);
    delivery->resolve = g_object_ref(resolve);
    delivery->reject = g_object_ref(reject);
    delivery->author = submission->author;
    webkit_web_page_send_message_to_view(page, request, NULL, reply_arrived, delivery);
}

static GBytes *read_wire(GPtrArray *arguments)
{
    if (arguments->len != 1 || !jsc_value_is_string(g_ptr_array_index(arguments, 0)))
        return NULL;
    g_autoptr(GBytes) encoded = jsc_value_to_string_as_bytes(g_ptr_array_index(arguments, 0));
    gsize length = 0;
    const gchar *data = g_bytes_get_data(encoded, &length);
    if (!length || length % 4 || length > (WF_INPUT_BYTES + 2u) / 3u * 4u || memchr(data, 0, length))
        return NULL;
    g_autofree gchar *base64 = g_strndup(data, length);
    gsize decoded_length = 0;
    g_autofree guint8 *decoded = g_base64_decode(base64, &decoded_length);
    if (!decoded_length || decoded_length > WF_INPUT_BYTES)
        return NULL;
    g_autofree gchar *canonical = g_base64_encode(decoded, decoded_length);
    if (strcmp(canonical, base64))
        return NULL;
    return g_bytes_new_take(g_steal_pointer(&decoded), decoded_length);
}

static JSCValue *dispatch(GPtrArray *arguments, gpointer opaque)
{
    g_autoptr(GBytes) wire = read_wire(arguments);
    Submission submission = { .surface = opaque, .wire = wire };
    return jsc_value_new_promise(jsc_context_get_current(), execute, &submission);
}

static JSCValue *dispatch_author(GPtrArray *arguments, gpointer opaque)
{
    g_autoptr(GBytes) wire = NULL;
    if (arguments->len == 1 && jsc_value_is_string(g_ptr_array_index(arguments, 0)))
        wire = jsc_value_to_string_as_bytes(g_ptr_array_index(arguments, 0));
    gsize length = 0;
    const gchar *bytes = wire ? g_bytes_get_data(wire, &length) : NULL;
    if (!valid_author_wire(bytes, length))
        g_clear_pointer(&wire, g_bytes_unref);
    Submission submission = { .surface = opaque, .wire = wire, .author = TRUE };
    return jsc_value_new_promise(jsc_context_get_current(), execute, &submission);
}

static void author_events_free(gpointer opaque)
{
    AuthorEvents *events = opaque;
    g_weak_ref_clear(&events->frame);
    g_object_unref(events->receive);
    g_free(events);
}

static gboolean author_event(WebKitWebPage *page, WebKitUserMessage *message, gpointer unused)
{
    (void)unused;
    if (g_strcmp0(webkit_user_message_get_name(message), "wf-gtk-author-event"))
        return FALSE;

    AuthorEvents *events = g_object_get_data(G_OBJECT(page), "wf-gtk-author-events");
    GVariant *parameters = webkit_user_message_get_parameters(message);
    if (events && parameters && g_variant_is_of_type(parameters, G_VARIANT_TYPE(WF_CALL))) {
        g_autoptr(WebKitFrame) frame = g_weak_ref_get(&events->frame);
        g_autoptr(GVariant) identity = g_variant_get_child_value(parameters, 0);
        if (current(page, frame, identity)) {
            g_autoptr(GVariant) wire = g_variant_get_child_value(parameters, 1);
            g_autoptr(JSCValue) receive = g_object_ref(events->receive);
            g_autoptr(JSCValue) value = author_json(jsc_value_get_context(receive), wire);
            if (value && jsc_value_is_object(value) && !jsc_value_is_array(value)) {
                complete_value(receive, value);
                webkit_user_message_send_reply(message, webkit_user_message_new("wf-gtk-author-event", NULL));
                return TRUE;
            }
        }
    }
    webkit_user_message_send_reply(message, webkit_user_message_new("wf-gtk-rejected", NULL));
    return TRUE;
}

static void page_created(WebKitWebProcessExtension *extension, WebKitWebPage *page, gpointer unused)
{
    (void)extension;
    (void)unused;
    g_signal_connect(page, "user-message-received", G_CALLBACK(author_event), NULL);
}

#ifdef WF_GTK_AUTHOR_QUALIFICATION
/* Restrict diagnostics to categories and asset coordinates. Exception text,
 * request data and document contents must never enter the startup log. */
static void startup_failure(const gchar *summary, gpointer unused)
{
    (void)unused;
    static guint emitted;
    if (summary && emitted < 6 && strlen(summary) <= 160 &&
        g_regex_match_simple("^(error|promise|preload|policy|resource) "
                             "(Error|TypeError|ReferenceError|SyntaxError|RangeError|SecurityError|Other) "
                             "([a-zA-Z0-9_-]+\\.(js|css)|unknown) [0-9]+:[0-9]+\\z", summary, 0, 0)) {
        ++emitted;
        g_printerr("GTK author startup: %s\n", summary);
    }
}

static void observe_startup(JSCContext *context)
{
    g_autoptr(JSCValue) report = jsc_value_new_function(context, "weftextGtkStartup",
        G_CALLBACK(startup_failure), NULL, NULL, G_TYPE_NONE, 1, G_TYPE_STRING);
    jsc_context_set_value(context, "weftextGtkStartup", report);
    g_autoptr(JSCValue) installed = jsc_context_evaluate(context,
        "(() => { const report = globalThis.weftextGtkStartup; delete globalThis.weftextGtkStartup;"
        "const observe = (type, event, error) => {"
        " const name = ['Error','TypeError','ReferenceError','SyntaxError','RangeError','SecurityError']"
        "   .includes(error?.name) ? error.name : 'Other';"
        " const source = event.filename || error?.sourceURL || event.target?.src || event.target?.href;"
        " const asset = typeof source === 'string' && source.startsWith('" WF_ORIGIN "/assets/')"
        "   ? source.slice(source.lastIndexOf('/') + 1) : 'unknown';"
        " report(type+' '+name+' '+asset+' '+(event.lineno || error?.line || 0)+':'+(event.colno || error?.column || 0));"
        "};"
        "addEventListener('error', e => observe(e.target === window ? 'error' : 'resource', e, e.error), true);"
        "addEventListener('unhandledrejection', e => observe('promise', e, e.reason));"
        "addEventListener('vite:preloadError', e => observe('preload', e, e.payload));"
        "addEventListener('securitypolicyviolation', e => observe('policy', e));"
        "})()", -1);
    (void)installed;
}
#endif

static void window_object_cleared(WebKitScriptWorld *world, WebKitWebPage *page,
                                  WebKitFrame *frame, gpointer unused)
{
    (void)unused;
    if (!webkit_frame_is_main_frame(frame))
        return;
    g_object_set_data(G_OBJECT(page), "wf-gtk-author-events", NULL);
    g_object_set_data(G_OBJECT(page), "wf-gtk-current-frame", NULL);
    if (g_strcmp0(webkit_frame_get_uri(frame), WF_ENTRY))
        return;
    g_autoptr(JSCContext) context = webkit_frame_get_js_context_for_script_world(frame, world);
    if (!context)
        return;
#ifdef WF_GTK_AUTHOR_QUALIFICATION
    observe_startup(context);
#endif
    g_autoptr(JSCValue) contract = jsc_value_new_from_json(context, local_contract);
    if (!contract || !jsc_value_is_object(contract))
        return;
    g_autofree gchar *epoch = g_uuid_string_random();
    g_autoptr(Surface) surface = g_new0(Surface, 1);
    g_atomic_ref_count_init(&surface->refs);
    g_weak_ref_init(&surface->frame, frame);
    g_weak_ref_init(&surface->page, page);
    surface->identity = g_variant_ref_sink(g_variant_new(WF_FRAME, webkit_web_page_get_id(page),
        webkit_frame_get_id(frame), TRUE, WF_ENTRY, epoch, host_nonce));
    g_autoptr(JSCValue) call = jsc_value_new_function_variadic(context, "weftextGtkCall",
        G_CALLBACK(dispatch), surface_ref(surface), surface_unref, JSC_TYPE_VALUE);
    g_autoptr(JSCValue) role = jsc_value_object_get_property(contract, "viewerRole");
    g_autofree gchar *role_name = role && jsc_value_is_string(role) ? jsc_value_to_string(role) : NULL;
    if (!g_strcmp0(role_name, "linuxControlledAuthor")) {
        g_autoptr(JSCValue) send = jsc_value_new_function_variadic(context, "weftextGtkAuthor",
            G_CALLBACK(dispatch_author), surface_ref(surface), surface_unref, JSC_TYPE_VALUE);
        jsc_context_set_value(context, "weftextGtkAuthor", send);
    }
    jsc_context_set_value(context, "weftextGtkCall", call);
    jsc_context_set_value(context, "weftextGtkContract", contract);
    g_autoptr(JSCValue) installed = jsc_context_evaluate(context,
        "(() => { const {localContract, viewerRole} = globalThis.weftextGtkContract;"
        "const call = globalThis.weftextGtkCall, send = globalThis.weftextGtkAuthor;"
        "delete globalThis.weftextGtkContract; delete globalThis.weftextGtkCall;"
        "delete globalThis.weftextGtkAuthor;"
        "if (viewerRole !== 'linuxControlledReadOnly' && viewerRole !== 'linuxControlledAuthor') return false;"
        "for (const entry of localContract.calls) Object.freeze(entry);"
        "Object.freeze(localContract.calls); Object.freeze(localContract.binding); Object.freeze(localContract);"
        "const port = { localContract, call, viewerRole };"
        "let receive = true;"
        "if (viewerRole === 'linuxControlledAuthor') {"
        "  if (typeof send !== 'function') return false;"
        "  const listeners = new Set();"
        "  port.closePort = Object.freeze({"
        "    postMessage(value) {"
        "      try { void send(JSON.stringify(value)).catch(() => {}); } catch {}"
        "    },"
        "    addEventListener(type, callback) {"
        "      if (type === 'message' && typeof callback === 'function') listeners.add(callback);"
        "    },"
        "    async prepareDocumentClose(request) {"
        "      const receipt = await send(JSON.stringify({...request, toJSON:undefined, type:'prepare-document-close'}));"
        "      if (!receipt || typeof receipt !== 'object' || Array.isArray(receipt))"
        "        throw new Error('nativeLocalResultUnknown');"
        "      return receipt;"
        "    }"
        "  });"
        "  receive = data => { for (const listener of listeners) listener({data}); };"
        "}"
        "Object.defineProperty(globalThis, 'weftextNative', {value:Object.freeze(port),"
        " writable:false, configurable:false});"
        "return receive; })()", -1);
    if (!installed || !jsc_value_to_boolean(installed))
        return;
    g_object_set_data_full(G_OBJECT(page), "wf-gtk-current-frame", g_variant_ref(surface->identity),
                           (GDestroyNotify)g_variant_unref);
    if (jsc_value_is_function(installed)) {
        AuthorEvents *events = g_new0(AuthorEvents, 1);
        g_weak_ref_init(&events->frame, frame);
        events->receive = g_object_ref(installed);
        g_object_set_data_full(G_OBJECT(page), "wf-gtk-author-events", events, author_events_free);
    }
    WebKitUserMessage *ready = webkit_user_message_new("wf-gtk-bound", surface->identity);
    webkit_web_page_send_message_to_view(page, ready, NULL, NULL, NULL);
}

G_MODULE_EXPORT void webkit_web_process_extension_initialize_with_user_data(
    WebKitWebProcessExtension *extension, const GVariant *data)
{
    GVariant *input = (GVariant *)data;
    if (!input || !g_variant_is_of_type(input, G_VARIANT_TYPE("(sssu)")))
        return;
    g_autofree gchar *host_mount = NULL;
    guint host_uid;
    g_variant_get(input, "(sssu)", &host_nonce, &local_contract, &host_mount, &host_uid);
    g_autofree gchar *actual_mount = g_file_read_link("/proc/self/ns/mnt", NULL);
    g_autofree gchar *status = NULL;
    if (!g_uuid_string_is_valid(host_nonce) || host_uid != (guint)geteuid() ||
        !actual_mount || !g_strcmp0(host_mount, actual_mount) ||
        !g_file_get_contents("/proc/self/status", &status, NULL, NULL) ||
        !g_regex_match_simple("(?m)^NoNewPrivs:[\t ]+1$", status, 0, 0) ||
        !g_regex_match_simple("(?m)^Seccomp:[\t ]+2$", status, 0, 0))
        return;
    g_signal_connect(extension, "page-created", G_CALLBACK(page_created), NULL);
    g_signal_connect(webkit_script_world_get_default(), "window-object-cleared",
                     G_CALLBACK(window_object_cleared), NULL);
}
