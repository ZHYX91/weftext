use super::window::TRAY_MESSAGE;
use std::{
    io::{self, Write},
    time::{Duration, Instant},
};
use weftext_messages::{UiLocale, UiMessage};
use windows::{
    Win32::{
        Foundation::{E_FAIL, HWND, LPARAM, POINT, WPARAM},
        UI::{Shell::*, WindowsAndMessaging::*},
    },
    core::{Error, HSTRING, Result},
};

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) enum Action {
    Library,
    Capture,
    Reminders,
    Resident,
    OpenOnLaunch,
    LoginStartup,
    Exit,
}
impl Action {
    fn id(self) -> usize {
        match self {
            Self::Library => 0x3001,
            Self::Capture => 0x3002,
            Self::Reminders => 0x3003,
            Self::Resident => 0x3004,
            Self::OpenOnLaunch => 0x3005,
            Self::LoginStartup => 0x3006,
            Self::Exit => 0x3007,
        }
    }
    pub fn decode(id: usize) -> Option<Self> {
        Some(match id {
            0x3001 => Self::Library,
            0x3002 => Self::Capture,
            0x3003 => Self::Reminders,
            0x3004 => Self::Resident,
            0x3005 => Self::OpenOnLaunch,
            0x3006 => Self::LoginStartup,
            0x3007 => Self::Exit,
            _ => return None,
        })
    }
}

struct Icon(HICON);
impl Drop for Icon {
    fn drop(&mut self) {
        unsafe {
            let _ = DestroyIcon(self.0);
        }
    }
}
struct Menu(HMENU);
impl Drop for Menu {
    fn drop(&mut self) {
        unsafe {
            let _ = DestroyMenu(self.0);
        }
    }
}

const RESTORE_DELAYS: &[Duration] = &[
    Duration::from_millis(250),
    Duration::from_secs(1),
    Duration::from_secs(2),
    Duration::from_secs(4),
    Duration::from_secs(8),
];

#[derive(Clone, Copy, Default)]
enum Restore {
    #[default]
    Idle,
    Pending {
        next: Instant,
        delays: &'static [Duration],
    },
    Retired,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
enum RegistrationFailure {
    AddIcon,
    SetVersion,
}
impl RegistrationFailure {
    fn stage(self) -> &'static str {
        match self {
            Self::AddIcon => "add-icon",
            Self::SetVersion => "set-version",
        }
    }
}

#[derive(Default)]
struct Registration {
    installed: bool,
    ready: bool,
    restore: Restore,
}
impl Registration {
    fn register(
        &mut self,
        refresh: bool,
        mut notify: impl FnMut(NOTIFY_ICON_MESSAGE) -> bool,
    ) -> std::result::Result<(), RegistrationFailure> {
        self.ready = false;
        // TaskbarCreated can also follow a DPI change with an existing icon.
        // Keep that exact registration instead of deleting it before a new add.
        let existing = refresh && notify(NIM_MODIFY);
        if !existing && !notify(NIM_ADD) {
            return Err(RegistrationFailure::AddIcon);
        }
        self.installed = true;
        if !notify(NIM_SETVERSION) {
            return Err(RegistrationFailure::SetVersion);
        }
        self.ready = true;
        Ok(())
    }

    fn request_restore(&mut self, now: Instant) {
        if matches!(self.restore, Restore::Idle) {
            self.ready = false;
            self.restore = Restore::Pending {
                next: now,
                delays: RESTORE_DELAYS,
            };
        }
    }

    fn advance_restore(
        &mut self,
        now: Instant,
        notify: impl FnMut(NOTIFY_ICON_MESSAGE) -> bool,
    ) -> Option<RegistrationFailure> {
        let Restore::Pending { next, delays } = self.restore else {
            return None;
        };
        if now < next {
            return None;
        }
        self.restore = Restore::Idle;
        let error = self.register(true, notify).err()?;
        if let Some((delay, remaining)) = delays.split_first() {
            self.restore = Restore::Pending {
                next: now + *delay,
                delays: remaining,
            };
            return None;
        }
        Some(error)
    }

    fn retire(&mut self) {
        self.restore = Restore::Retired;
        self.ready = false;
    }
}

pub(super) struct Tray {
    data: NOTIFYICONDATAW,
    _icon: Icon,
    registration: Registration,
}
impl Tray {
    pub fn new(hwnd: HWND) -> Result<Self> {
        let bytes = include_bytes!("../../../../packaging/windows/assets/weftext.ico");
        if bytes.len() < 22 || bytes[..4] != [0, 0, 1, 0] {
            return Err(Error::new(
                windows::Win32::Foundation::E_INVALIDARG,
                "Product icon is not a complete ICO",
            ));
        }
        let count = u16::from_le_bytes([bytes[4], bytes[5]]) as usize;
        if count == 0 || count > 64 || 6 + 16 * count > bytes.len() {
            return Err(Error::from(windows::Win32::Foundation::E_INVALIDARG));
        }
        let entry = &bytes[6..22];
        let length = u32::from_le_bytes(
            entry[8..12]
                .try_into()
                .map_err(|_| Error::from(windows::Win32::Foundation::E_INVALIDARG))?,
        ) as usize;
        let offset = u32::from_le_bytes(
            entry[12..16]
                .try_into()
                .map_err(|_| Error::from(windows::Win32::Foundation::E_INVALIDARG))?,
        ) as usize;
        let pixels = bytes
            .get(
                offset
                    ..offset
                        .checked_add(length)
                        .ok_or_else(|| Error::from(windows::Win32::Foundation::E_INVALIDARG))?,
            )
            .ok_or_else(|| Error::from(windows::Win32::Foundation::E_INVALIDARG))?;
        let icon = Icon(unsafe {
            CreateIconFromResourceEx(pixels, true, 0x00030000, 32, 32, LR_DEFAULTCOLOR)?
        });
        let mut data = NOTIFYICONDATAW {
            cbSize: std::mem::size_of::<NOTIFYICONDATAW>() as u32,
            hWnd: hwnd,
            uID: 1,
            uFlags: NIF_MESSAGE | NIF_ICON | NIF_TIP,
            uCallbackMessage: TRAY_MESSAGE,
            hIcon: icon.0,
            ..Default::default()
        };
        for (target, source) in data.szTip.iter_mut().zip("Weftext".encode_utf16()) {
            *target = source;
        }
        data.Anonymous.uVersion = NOTIFYICON_VERSION_4;
        let mut tray = Self {
            data,
            _icon: icon,
            registration: Registration::default(),
        };
        // Startup still requires a working v4 tray. Shell_NotifyIconW only
        // specifies a BOOL result, so keep a fixed step instead of GetLastError.
        tray.registration
            .register(false, |action| unsafe {
                Shell_NotifyIconW(action, &tray.data).as_bool()
            })
            .map_err(|error| Error::new(E_FAIL, error.stage()))?;
        Ok(tray)
    }

    pub fn accepts_callbacks(&self) -> bool {
        self.registration.ready
    }

    pub fn request_restore(&mut self, now: Instant) {
        self.registration.request_restore(now);
    }

    pub fn advance_restore(&mut self, now: Instant) {
        if let Some(error) = self.registration.advance_restore(now, |action| unsafe {
            Shell_NotifyIconW(action, &self.data).as_bool()
        }) {
            let _ = writeln!(
                io::stderr().lock(),
                "Weftext could not restore its tray icon ({})",
                error.stage()
            );
        }
    }

    pub fn retire(&mut self) {
        self.registration.retire();
    }
    pub fn popup(
        &self,
        locale: UiLocale,
        prefs: weftext_core::DesktopPreferences,
        startup: super::startup::Observation,
        capture_ready: bool,
        cli_service: bool,
    ) -> Result<Option<Action>> {
        if !self.accepts_callbacks() {
            return Ok(None);
        }
        let menu = Menu(unsafe { CreatePopupMenu()? });
        if cli_service {
            unsafe {
                AppendMenuW(
                    menu.0,
                    MF_STRING | MF_GRAYED,
                    0,
                    &HSTRING::from(UiMessage::desktop_cli_service_active().render(locale)),
                )?;
            }
        }
        let items = [
            (
                Action::Library,
                UiMessage::desktop_show_library(),
                false,
                true,
            ),
            (
                Action::Capture,
                UiMessage::desktop_capture(),
                false,
                capture_ready,
            ),
            (Action::Reminders, UiMessage::reminder_label(), false, true),
            (
                Action::Resident,
                UiMessage::desktop_resident(),
                prefs.resident,
                true,
            ),
            (
                Action::OpenOnLaunch,
                UiMessage::desktop_open_interface(),
                prefs.open_library_on_launch,
                true,
            ),
            (
                Action::LoginStartup,
                match startup.state {
                    super::startup::State::Unavailable => UiMessage::native_startup_unavailable(),
                    super::startup::State::Unknown => UiMessage::desktop_startup_request_failed(),
                    super::startup::State::DisabledByUser
                    | super::startup::State::DisabledByPolicy => {
                        UiMessage::desktop_startup_disabled()
                    }
                    super::startup::State::EnabledByPolicy => UiMessage::desktop_startup_managed(),
                    _ => UiMessage::desktop_login_startup(),
                },
                prefs.login_startup_requested && startup.enabled(),
                startup.can_request(),
            ),
            (Action::Exit, UiMessage::desktop_exit(), false, true),
        ];
        for (action, label, checked, enabled) in items {
            if !enabled && action == Action::Capture {
                continue;
            } // No Capture command until the real controller is integrated.
            let flags = MF_STRING
                | if checked { MF_CHECKED } else { MF_UNCHECKED }
                | if enabled { MF_ENABLED } else { MF_GRAYED };
            unsafe {
                AppendMenuW(
                    menu.0,
                    flags,
                    action.id(),
                    &HSTRING::from(label.render(locale)),
                )?;
            }
        }
        let mut point = POINT::default();
        unsafe {
            GetCursorPos(&mut point)?;
            let _ = SetForegroundWindow(self.data.hWnd);
        }
        let selected = unsafe {
            TrackPopupMenuEx(
                menu.0,
                (TPM_RETURNCMD | TPM_RIGHTBUTTON | TPM_NONOTIFY).0,
                point.x,
                point.y,
                self.data.hWnd,
                None,
            )
        }
        .0 as usize;
        unsafe {
            PostMessageW(Some(self.data.hWnd), WM_NULL, WPARAM(0), LPARAM(0))?;
        }
        Ok(Action::decode(selected))
    }
}
impl Drop for Tray {
    fn drop(&mut self) {
        if self.registration.installed {
            unsafe {
                let _ = Shell_NotifyIconW(NIM_DELETE, &self.data);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn initial_registration_requires_add_and_version_confirmation() {
        let mut registration = Registration::default();
        let mut calls = Vec::new();
        let outcome = registration.register(false, |action| {
            calls.push(action);
            action == NIM_ADD
        });
        assert_eq!(calls, [NIM_ADD, NIM_SETVERSION]);
        assert_eq!(outcome, Err(RegistrationFailure::SetVersion));
        assert!(registration.installed);
        assert!(!registration.ready);
    }

    #[test]
    fn restore_reuses_an_existing_icon_and_confirms_its_version() {
        let mut registration = Registration::default();
        let now = Instant::now();
        registration.request_restore(now);
        let mut calls = Vec::new();
        assert_eq!(
            registration.advance_restore(now, |action| {
                calls.push(action);
                true
            }),
            None
        );
        assert_eq!(calls, [NIM_MODIFY, NIM_SETVERSION]);
        assert!(registration.ready);
        assert_eq!(registration.advance_restore(now, |_| unreachable!()), None);
    }

    #[test]
    fn restore_retries_a_partial_add_without_repeating_the_add() {
        let mut registration = Registration::default();
        let now = Instant::now();
        registration.request_restore(now);
        let mut calls = Vec::new();
        assert_eq!(
            registration.advance_restore(now, |action| {
                calls.push(action);
                action == NIM_ADD
            }),
            None
        );
        assert_eq!(calls, [NIM_MODIFY, NIM_ADD, NIM_SETVERSION]);
        assert!(registration.installed);
        assert!(!registration.ready);
        assert_eq!(registration.advance_restore(now, |_| unreachable!()), None);

        calls.clear();
        assert_eq!(
            registration.advance_restore(now + RESTORE_DELAYS[0], |action| {
                calls.push(action);
                true
            }),
            None
        );
        assert_eq!(calls, [NIM_MODIFY, NIM_SETVERSION]);
        assert!(registration.ready);
    }

    #[test]
    fn repeated_restore_requests_keep_the_backoff_and_exhaustion_bound() {
        let mut registration = Registration::default();
        let mut now = Instant::now();
        registration.request_restore(now);
        let mut calls = Vec::new();
        for delay in RESTORE_DELAYS {
            assert_eq!(
                registration.advance_restore(now, |action| {
                    calls.push(action);
                    false
                }),
                None
            );
            registration.request_restore(now);
            assert_eq!(registration.advance_restore(now, |_| unreachable!()), None);
            now += *delay;
        }
        assert_eq!(
            registration.advance_restore(now, |action| {
                calls.push(action);
                false
            }),
            Some(RegistrationFailure::AddIcon)
        );
        assert_eq!(
            calls,
            [NIM_MODIFY, NIM_ADD].repeat(RESTORE_DELAYS.len() + 1)
        );
        assert!(!registration.ready);
        assert_eq!(registration.advance_restore(now, |_| unreachable!()), None);

        registration.request_restore(now);
        assert_eq!(registration.advance_restore(now, |_| true), None);
        assert!(registration.ready);
    }

    #[test]
    fn retirement_discards_pending_retries_without_releasing_icon_ownership() {
        let mut registration = Registration::default();
        registration.register(false, |_| true).unwrap();
        let now = Instant::now();
        registration.request_restore(now);
        registration.retire();
        registration.request_restore(now);
        assert_eq!(registration.advance_restore(now, |_| unreachable!()), None);
        assert!(registration.installed);
        assert!(!registration.ready);
    }
}
