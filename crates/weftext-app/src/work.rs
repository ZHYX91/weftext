//! Owner-scoped work tracking. Dropping a request/JoinHandle does not make an
//! accepted Core write, conversion or child process disappear.
use std::{
    future::Future,
    sync::{
        Arc, OnceLock,
        atomic::{AtomicBool, AtomicUsize, Ordering},
    },
};
use tokio::{sync::Notify, task::JoinHandle};

#[derive(Clone, Default)]
pub(crate) struct Registry(Arc<Inner>);

tokio::task_local! { static OWNER: Registry; }

#[derive(Default)]
struct Inner {
    active: AtomicUsize,
    failed: AtomicBool,
    changed: Notify,
}

pub(crate) struct Permit(Registry);
impl Drop for Permit {
    fn drop(&mut self) {
        if self.0.0.active.fetch_sub(1, Ordering::AcqRel) == 1 {
            self.0.0.changed.notify_waiters();
        }
    }
}

// A disconnected waiter can no longer observe a JoinError. Keep faults with
// the owner or Query that needs proof all its accepted work completed.
struct ObservedJob {
    permit: Option<Permit>,
    check: bool,
}
impl ObservedJob {
    fn new(permit: Option<Permit>, check: bool) -> Self {
        Self { permit, check }
    }

    fn finish(mut self) {
        self.permit.take();
    }
}
impl Drop for ObservedJob {
    fn drop(&mut self) {
        if self.check
            && let Some(permit) = &self.permit
        {
            permit.0.mark_failed();
        }
    }
}

impl Registry {
    pub(crate) fn mark_failed(&self) {
        self.0.failed.store(true, Ordering::Release);
        self.0.changed.notify_waiters();
    }

    pub(crate) fn enter(&self) -> Permit {
        self.0.active.fetch_add(1, Ordering::AcqRel);
        Permit(self.clone())
    }

    /// Called only after request/scheduler admission is closed and accepted HTTP
    /// handlers have drained. Nested work from those handlers is still tracked;
    /// closing admission never rejects the tail of an already accepted write.
    pub(crate) async fn drain(&self) -> std::io::Result<()> {
        loop {
            let changed = self.0.changed.notified();
            tokio::pin!(changed);
            changed.as_mut().enable();
            if self.0.active.load(Ordering::Acquire) == 0 {
                return if self.0.failed.load(Ordering::Acquire) {
                    Err(std::io::Error::other(
                        "Accepted worker quiescence was not confirmed",
                    ))
                } else {
                    Ok(())
                };
            }
            changed.await;
        }
    }
}

fn process_registry() -> &'static Registry {
    static REGISTRY: OnceLock<Registry> = OnceLock::new();
    REGISTRY.get_or_init(Registry::default)
}

pub(crate) fn registry() -> Registry {
    OWNER
        .try_with(Clone::clone)
        .unwrap_or_else(|_| process_registry().clone())
}

pub(crate) fn fault() {
    registry().mark_failed();
    let _ = crate::query_runs::CURRENT.try_with(|run| run.jobs.mark_failed());
}

/// Starts an independent root task for its actual owner. It does not inherit
/// another owner's work registry or Query ticket from the caller.
pub(crate) fn spawn_owned<F>(
    runtime: &tokio::runtime::Handle,
    owner: Registry,
    future: F,
) -> JoinHandle<F::Output>
where
    F: Future + Send + 'static,
    F::Output: Send + 'static,
{
    let job = ObservedJob::new(Some(owner.enter()), true);
    runtime.spawn(OWNER.scope(owner, async move {
        let output = future.await;
        job.finish();
        output
    }))
}

pub(crate) fn spawn<F>(future: F) -> JoinHandle<F::Output>
where
    F: Future + Send + 'static,
    F::Output: Send + 'static,
{
    let owner = OWNER.try_with(Clone::clone).ok();
    let permit = owner
        .as_ref()
        .map_or_else(|| process_registry().enter(), Registry::enter);
    let query = crate::query_runs::CURRENT.try_with(Arc::clone).ok();
    let query_job = ObservedJob::new(query.as_ref().map(|q| q.jobs.enter()), true);
    let owner_job = ObservedJob::new(Some(permit), owner.is_some());
    tokio::spawn(async move {
        let task = async move {
            let output = match query {
                Some(run) => crate::query_runs::CURRENT.scope(run, future).await,
                None => future.await,
            };
            query_job.finish();
            owner_job.finish();
            output
        };
        match owner {
            Some(owner) => OWNER.scope(owner, task).await,
            None => task.await,
        }
    })
}

pub(crate) fn spawn_blocking<F, R>(operation: F) -> JoinHandle<R>
where
    F: FnOnce() -> R + Send + 'static,
    R: Send + 'static,
{
    let owner = OWNER.try_with(Clone::clone).ok();
    let permit = owner
        .as_ref()
        .map_or_else(|| process_registry().enter(), Registry::enter);
    let query = crate::query_runs::CURRENT.try_with(Arc::clone).ok();
    let query_job = ObservedJob::new(query.as_ref().map(|q| q.jobs.enter()), true);
    let owner_job = ObservedJob::new(Some(permit), owner.is_some());
    tokio::task::spawn_blocking(move || {
        let task = move || {
            let output = match query {
                Some(run) => {
                    crate::query_runs::CURRENT.sync_scope(run.clone(), || run.read(operation))
                }
                None => operation(),
            };
            query_job.finish();
            owner_job.finish();
            output
        };
        match owner {
            Some(owner) => OWNER.sync_scope(owner, task),
            None => task(),
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn detached_accepted_work_remains_visible_until_actual_completion() {
        let registry = Registry::default();
        let permit = registry.enter();
        let (release, released) = tokio::sync::oneshot::channel();
        let task = tokio::spawn(async move {
            let _permit = permit;
            let _ = released.await;
        });
        drop(task);
        assert!(
            tokio::time::timeout(std::time::Duration::from_millis(20), registry.drain())
                .await
                .is_err()
        );
        release.send(()).unwrap();
        tokio::time::timeout(std::time::Duration::from_secs(2), registry.drain())
            .await
            .unwrap()
            .unwrap();
    }

    #[tokio::test]
    async fn scoped_owner_tracks_nested_work_and_contains_faults() {
        use std::time::Duration;
        use tokio::{sync::oneshot, time::timeout};

        let first = Registry::default();
        let second = Registry::default();
        let (started, starting) = oneshot::channel();
        let (release, released) = oneshot::channel();
        let runtime = tokio::runtime::Handle::current();
        drop(spawn_owned(&runtime, second.clone(), async move {
            spawn_blocking(move || {
                drop(spawn(async move {
                    started.send(()).unwrap();
                    released.await.unwrap();
                }));
            })
            .await
            .unwrap();
        }));
        timeout(Duration::from_secs(2), starting)
            .await
            .unwrap()
            .unwrap();
        first.drain().await.unwrap();
        spawn_owned(&runtime, first.clone(), async { fault() })
            .await
            .unwrap();
        assert!(first.drain().await.is_err());
        assert!(
            timeout(Duration::from_millis(20), second.drain())
                .await
                .is_err()
        );
        release.send(()).unwrap();
        timeout(Duration::from_secs(2), second.drain())
            .await
            .unwrap()
            .unwrap();
        let failed_worker = spawn_owned(&runtime, second.clone(), async {
            drop(spawn(async { panic!("detached native worker fault") }));
        });
        failed_worker.await.unwrap();
        assert!(second.drain().await.is_err());
        assert!(Arc::ptr_eq(&registry().0, &process_registry().0));
    }
}
