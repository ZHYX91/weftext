#include <gtk/gtk.h>

#include "recovery.h"

typedef enum {
    INSPECT, KEEP, OPEN
} Action;

typedef struct {
    WfGtkRecovery *original;
    WfGtkOwner *editor;
    WfGtkRecoverySources sources;
    Action action;
    int observation;
    gboolean refused;
} ReviewJob;

typedef struct {
    WfGtkRecovery *original;
    WfGtkOwner *editor;
    GMainLoop *loop;
    GtkLabel *status;
    GtkTextBuffer *before;
    GtkTextBuffer *after;
    GtkWidget *refresh;
    GtkWidget *keep;
    GtkWidget *open;
    GtkWidget *close;
    gboolean chinese;
    gboolean busy;
} RecoveryView;

static gboolean chinese_locale(void)
{
    for (const gchar *const *name = g_get_language_names(); *name; ++name) {
        if (g_str_has_prefix(*name, "zh"))
            return TRUE;
        if (g_str_has_prefix(*name, "en"))
            return FALSE;
    }
    return TRUE;
}

static gchar *label(RecoveryView *view, WfGtkRecoveryLabel key)
{
    WfGtkBytes text = wf_gtk_recovery_label(key, view->chinese);
    return g_strndup((const gchar *)text.data, text.len);
}

static void status(RecoveryView *view, WfGtkRecoveryLabel key)
{
    g_autofree gchar *text = label(view, key);
    gtk_label_set_text(view->status, text);
}

static gboolean set_source(GtkTextBuffer *buffer, WfGtkBytes source)
{
    if (!source.len) {
        gtk_text_buffer_set_text(buffer, "", 0);
        return TRUE;
    }
    if (source.len > G_MAXINT || !g_utf8_validate((const gchar *)source.data, (gssize)source.len, NULL)) {
        gtk_text_buffer_set_text(buffer, "", 0);
        return FALSE;
    }
    gtk_text_buffer_set_text(buffer, (const gchar *)source.data, (gint)source.len);
    return TRUE;
}

static void show_review(RecoveryView *view, const ReviewJob *job)
{
    gboolean before_readable = set_source(view->before, job->sources.before);
    gboolean after_readable = set_source(view->after, job->sources.after);
    int observation = job->observation;
    const WfGtkRecoveryLabel labels[] = {
        [WF_RECOVERY_UNAVAILABLE] = WF_RECOVERY_UNAVAILABLE_LABEL,
        [WF_RECOVERY_BEFORE] = WF_RECOVERY_BEFORE_STATUS,
        [WF_RECOVERY_AFTER] = WF_RECOVERY_AFTER_STATUS,
        [WF_RECOVERY_THIRD_STATE] = WF_RECOVERY_THIRD_STATE_LABEL,
        [WF_RECOVERY_COMMITTED] = WF_RECOVERY_COMMITTED_LABEL,
        [WF_RECOVERY_RESOLVED] = WF_RECOVERY_RESOLVED_LABEL,
    };
    if (!before_readable || !after_readable || observation < 0 || (gsize)observation >= G_N_ELEMENTS(labels))
        observation = WF_RECOVERY_UNAVAILABLE;
    if (job->refused) {
        status(view, job->action == OPEN ? WF_RECOVERY_EDITOR_UNAVAILABLE_LABEL : WF_RECOVERY_CHANGED_LABEL);
    } else {
        status(view, labels[observation]);
    }
    gtk_widget_set_visible(view->keep, observation == WF_RECOVERY_BEFORE || observation == WF_RECOVERY_AFTER);
    gtk_widget_set_visible(view->open, observation == WF_RECOVERY_COMMITTED || observation == WF_RECOVERY_RESOLVED);
}

static void execute(GTask *task, gpointer source, gpointer task_data, GCancellable *unused)
{
    (void)source;
    (void)unused;
    ReviewJob *job = task_data;
    switch (job->action) {
    case INSPECT:
        job->observation = wf_gtk_recovery_inspect(job->original, &job->sources);
        break;
    case KEEP:
        job->refused = !wf_gtk_recovery_keep_current(job->original);
        if (!job->refused)
            job->observation = wf_gtk_recovery_inspect(job->original, &job->sources);
        break;
    case OPEN:
        job->editor = wf_gtk_recovery_open_editor(job->original);
        job->refused = !job->editor;
        break;
    }
    g_task_return_boolean(task, TRUE);
}

static void complete(GObject *source, GAsyncResult *result, gpointer opaque)
{
    (void)source;
    RecoveryView *view = opaque;
    GTask *task = G_TASK(result);
    const ReviewJob *job = g_task_get_task_data(task);
    (void)g_task_propagate_boolean(task, NULL);
    view->busy = FALSE;
    if (job->editor) {
        view->editor = job->editor;
        g_main_loop_quit(view->loop);
        return;
    }
    gtk_widget_set_sensitive(view->refresh, TRUE);
    gtk_widget_set_sensitive(view->keep, TRUE);
    gtk_widget_set_sensitive(view->open, TRUE);
    gtk_widget_set_sensitive(view->close, TRUE);
    show_review(view, job);
}

static void start(RecoveryView *view, Action action)
{
    if (view->busy)
        return;
    view->busy = TRUE;
    gtk_widget_set_sensitive(view->refresh, FALSE);
    gtk_widget_set_sensitive(view->keep, FALSE);
    gtk_widget_set_sensitive(view->open, FALSE);
    gtk_widget_set_sensitive(view->close, FALSE);
    status(view, WF_RECOVERY_LOADING_LABEL);
    ReviewJob *job = g_new0(ReviewJob, 1);
    job->original = view->original;
    job->action = action;
    g_autoptr(GTask) task = g_task_new(NULL, NULL, complete, view);
    g_task_set_task_data(task, job, g_free);
    g_task_run_in_thread(task, execute);
}

static gboolean close_requested(GtkWindow *window, gpointer opaque)
{
    (void)window;
    RecoveryView *view = opaque;
    if (!view->busy)
        g_main_loop_quit(view->loop);
    return TRUE;
}

static void clicked(GtkButton *button, gpointer opaque)
{
    RecoveryView *view = opaque;
    GtkWidget *widget = GTK_WIDGET(button);
    if (widget == view->close) {
        close_requested(NULL, view);
    } else {
        start(view, widget == view->keep ? KEEP : widget == view->open ? OPEN : INSPECT);
    }
}

static GtkWidget *button(RecoveryView *view, GtkBox *row, WfGtkRecoveryLabel key)
{
    g_autofree gchar *text = label(view, key);
    GtkWidget *widget = gtk_button_new_with_label(text);
    gtk_box_append(row, widget);
    g_signal_connect(widget, "clicked", G_CALLBACK(clicked), view);
    return widget;
}

static GtkTextBuffer *source_pane(RecoveryView *view, GtkBox *row, WfGtkRecoveryLabel key)
{
    g_autofree gchar *text = label(view, key);
    GtkWidget *pane = gtk_box_new(GTK_ORIENTATION_VERTICAL, 4);
    GtkWidget *title = gtk_label_new(text);
    gtk_label_set_xalign(GTK_LABEL(title), 0.0);
    gtk_box_append(GTK_BOX(pane), title);
    GtkWidget *scroll = gtk_scrolled_window_new();
    gtk_widget_set_vexpand(scroll, TRUE);
    gtk_box_append(GTK_BOX(pane), scroll);
    GtkWidget *code = gtk_text_view_new();
    gtk_text_view_set_editable(GTK_TEXT_VIEW(code), FALSE);
    gtk_text_view_set_monospace(GTK_TEXT_VIEW(code), TRUE);
    gtk_accessible_update_property(GTK_ACCESSIBLE(code), GTK_ACCESSIBLE_PROPERTY_LABEL, text, -1);
    gtk_scrolled_window_set_child(GTK_SCROLLED_WINDOW(scroll), code);
    gtk_box_append(row, pane);
    return gtk_text_view_get_buffer(GTK_TEXT_VIEW(code));
}

int wf_gtk_run_recovery(WfGtkRecovery *recovery, WfGtkOwner **editor)
{
    g_autoptr(GMainLoop) loop = g_main_loop_new(NULL, FALSE);
    RecoveryView view = { .original = recovery, .loop = loop, .chinese = chinese_locale() };
    GtkWindow *window = GTK_WINDOW(gtk_window_new());
    g_autofree gchar *title = label(&view, WF_RECOVERY_TITLE);
    gtk_window_set_title(window, title);
    gtk_window_set_default_size(window, 1000, 640);
    g_signal_connect(window, "close-request", G_CALLBACK(close_requested), &view);
    GtkWidget *page = gtk_box_new(GTK_ORIENTATION_VERTICAL, 12);
    gtk_widget_set_margin_start(page, 18);
    gtk_widget_set_margin_end(page, 18);
    gtk_widget_set_margin_top(page, 18);
    gtk_widget_set_margin_bottom(page, 18);
    gtk_window_set_child(window, page);

    GtkWidget *operation = gtk_box_new(GTK_ORIENTATION_HORIZONTAL, 8);
    g_autofree gchar *operation_label = label(&view, WF_RECOVERY_OPERATION_LABEL);
    WfGtkBytes id = wf_gtk_recovery_operation_id(recovery);
    g_autofree gchar *operation_id = g_strndup((const gchar *)id.data, id.len);
    GtkWidget *id_label = gtk_label_new(operation_id);
    gtk_label_set_selectable(GTK_LABEL(id_label), TRUE);
    gtk_box_append(GTK_BOX(operation), gtk_label_new(operation_label));
    gtk_box_append(GTK_BOX(operation), id_label);
    gtk_box_append(GTK_BOX(page), operation);

    view.status = GTK_LABEL(gtk_label_new(NULL));
    gtk_label_set_xalign(view.status, 0.0);
    gtk_label_set_wrap(view.status, TRUE);
    gtk_box_append(GTK_BOX(page), GTK_WIDGET(view.status));
    GtkWidget *sources = gtk_box_new(GTK_ORIENTATION_HORIZONTAL, 12);
    gtk_box_set_homogeneous(GTK_BOX(sources), TRUE);
    gtk_widget_set_vexpand(sources, TRUE);
    gtk_box_append(GTK_BOX(page), sources);
    view.before = source_pane(&view, GTK_BOX(sources), WF_RECOVERY_BEFORE_LABEL);
    view.after = source_pane(&view, GTK_BOX(sources), WF_RECOVERY_AFTER_LABEL);

    GtkBox *buttons = GTK_BOX(gtk_box_new(GTK_ORIENTATION_HORIZONTAL, 8));
    gtk_widget_set_halign(GTK_WIDGET(buttons), GTK_ALIGN_END);
    gtk_box_append(GTK_BOX(page), GTK_WIDGET(buttons));
    view.close = button(&view, buttons, WF_RECOVERY_CLOSE_LABEL);
    view.refresh = button(&view, buttons, WF_RECOVERY_REFRESH_LABEL);
    view.keep = button(&view, buttons, WF_RECOVERY_KEEP_LABEL);
    view.open = button(&view, buttons, WF_RECOVERY_OPEN_LABEL);
    gtk_widget_set_visible(view.keep, FALSE);
    gtk_widget_set_visible(view.open, FALSE);
    gtk_widget_add_css_class(view.open, "suggested-action");

    start(&view, INSPECT);
    gtk_window_present(window);
    g_main_loop_run(loop);
    gtk_window_destroy(window);
    *editor = view.editor;
    return wf_gtk_recovery_close(recovery);
}
