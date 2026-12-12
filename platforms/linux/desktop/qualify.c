#include "qualify.h"

typedef struct {
    WfQualificationDone done;
    gpointer data;
} Awaiting;

/* These calls run against the actual bundled document, through its real native
 * WebProcess port. The installed viewer does not compile this test source. */
static const gchar script[] =
    "function require(ok, why) { if (!ok) throw new Error(why); }\n"
    "const port = window.weftextNative;\n"
    "require(window.top === window && port?.viewerRole === 'linuxControlledReadOnly', 'viewer-role');\n"
    "const encoding = new TextEncoder(), decoding = new TextDecoder('utf-8', {fatal:true});\n"
    "function encode(text) { return btoa(Array.from(encoding.encode(text), b => String.fromCharCode(b)).join('')); }\n"
    "function decode(text) { return decoding.decode(Uint8Array.from(atob(text), c => c.charCodeAt(0))); }\n"
    "function uuid() {\n"
    "  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6]&15)|64; b[8] = (b[8]&63)|128;\n"
    "  const s = Array.from(b, n => n.toString(16).padStart(2, '0')).join('');\n"
    "  return [s.slice(0,8),s.slice(8,12),s.slice(12,16),s.slice(16,20),s.slice(20)].join('-');\n"
    "}\n"
    "async function call(kind, body) {\n"
    "  const requestId = uuid();\n"
    "  const wire = {schemaVersion:1,...port.localContract.binding,requestId,kind,bodyBase64:body === undefined ? '' : encode(JSON.stringify(body))};\n"
    "  const reply = JSON.parse(decode(await port.call(encode(JSON.stringify(wire)))));\n"
    "  require(reply.requestId === requestId && Object.entries(port.localContract.binding)"
    "    .every(([key,value]) => reply[key] === value), 'native-reply-binding');\n"
    "  return {status:reply.status, body:JSON.parse(decode(reply.bodyBase64))};\n"
    "}\n"
    "const limit = performance.now() + 18000;\n"
    "let projection;\n"
    "while (!(projection = document.querySelector('.flow-document.reading-appearance'))?.textContent.includes(marker)"
    "       && performance.now() < limit) await new Promise(resolve => setTimeout(resolve, 80));\n"
    "require(projection?.textContent.includes(marker) && !projection.querySelector('[contenteditable=true]'), 'rendered-read-only-document');\n"
    "const styles = [...document.querySelectorAll('link[rel=stylesheet]')];\n"
    "require(styles.length && styles.every(link => link.sheet && !link.sheet.disabled), 'bundled-stylesheets');\n"
    "const boot = await call('capabilities');\n"
    "const initial = boot.body.initialDocument;\n"
    "require(boot.status === 200 && initial?.source.includes(marker) && boot.body.capabilities.ordinaryFiles === false, 'enrolled-initial-note');\n"
    "const sha = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoding.encode(initial.source))),"
    "  b => b.toString(16).padStart(2, '0')).join('');\n"
    "require(sha === sourceSha256, 'exact-original-source');\n"
    "const compiled = await call('render', {sessionId:initial.sessionId,source:initial.source,serial:1});\n"
    "require(compiled.status === 200 && compiled.body.sessionId === initial.sessionId"
    "  && compiled.body.html.includes(marker), 'original-broker-render');\n"
    "const foreign = await call('open', {path:outside,root:outsideRoot});\n"
    "require(foreign.status !== 200 && foreign.body.error?.code === 'outsideRoot'"
    "  && !JSON.stringify(foreign.body).includes('Owned acceptance sentinel outside'), 'outside-root-read');\n"
    "require(!port.localContract.calls.some(call => call.kind === 'save'), 'read-only-advertised-contract');\n"
    "require(!port.localContract.calls.some(call => call.kind.startsWith('clientPreferences'))"
    "  && !document.querySelector('[data-control-role=interface-locale]'), 'read-only-profile-preferences-hidden');\n"
    "for (const [kind, body] of [['clientPreferencesRead', {}],"
    "  ['clientPreferencesUpdate', {expectedRevision:0,preferences:{uiLocale:'en-US'}}]]) {\n"
    "  let unavailable = false;\n"
    "  try { await call(kind, body); } catch (reason) { unavailable = reason === 'nativeLocalReadOnly'; }\n"
    "  require(unavailable, 'read-only-profile-preferences-rejected');\n"
    "}\n"
    "let denied = false;\n"
    "try { await call('save', {sessionId:initial.sessionId,baseId:initial.baseId,"
    "  source:initial.source+'\\nRejected native viewer mutation.\\n',operationId:uuid()}); }"
    "catch (reason) { denied = reason === 'nativeLocalReadOnly'; }\n"
    "require(denied, 'native-mutation-rejected');\n"
    "return port.localContract.binding.ownerId;\n";

static void completed(GObject *source, GAsyncResult *result, gpointer data)
{
    Awaiting *awaiting = data;
    g_autoptr(GError) error = NULL;
    g_autoptr(JSCValue) value =
        webkit_web_view_call_async_javascript_function_finish(WEBKIT_WEB_VIEW(source), result, &error);
    g_autofree gchar *owner = value && jsc_value_is_string(value) ? jsc_value_to_string(value) : NULL;
    if (!owner || !g_uuid_string_is_valid(owner)) {
        g_printerr("GTK bundled application qualification failed: %s\n", error ? error->message : "unconfirmed result");
        g_clear_pointer(&owner, g_free);
    }
    awaiting->done(owner, awaiting->data);
    g_free(awaiting);
}

void wf_qualify_view(WebKitWebView *view, const gchar *outside, const gchar *outside_root,
                    const gchar *source_sha256, const gchar *marker,
                    GCancellable *cancel, WfQualificationDone done, gpointer data)
{
    GVariantBuilder arguments;
    g_variant_builder_init(&arguments, G_VARIANT_TYPE_VARDICT);
    g_variant_builder_add(&arguments, "{sv}", "outside", g_variant_new_string(outside));
    g_variant_builder_add(&arguments, "{sv}", "outsideRoot", g_variant_new_string(outside_root));
    g_variant_builder_add(&arguments, "{sv}", "sourceSha256", g_variant_new_string(source_sha256));
    g_variant_builder_add(&arguments, "{sv}", "marker", g_variant_new_string(marker));
    Awaiting *awaiting = g_new(Awaiting, 1);
    *awaiting = (Awaiting){ .done = done, .data = data };
    webkit_web_view_call_async_javascript_function(view, script, sizeof(script) - 1,
        g_variant_builder_end(&arguments), NULL, "weftext-bundle://app/gtk-qualification", cancel, completed, awaiting);
}
