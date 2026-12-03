use serde::Serialize;
use std::mem::size_of;
use windows::Win32::Foundation::{HWND, RECT};
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS};
use windows::Win32::UI::Shell::{
    SHQueryUserNotificationState, QUNS_PRESENTATION_MODE, QUNS_RUNNING_D3D_FULL_SCREEN,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GetClassNameW, GetForegroundWindow, GetWindowLongW, GetWindowRect, IsIconic, IsWindowVisible,
    SetWindowLongW, SystemParametersInfoW, GWL_EXSTYLE, SPI_GETWORKAREA,
    SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
    WS_EX_TRANSPARENT,
};

#[derive(Clone, Serialize, PartialEq)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

#[derive(Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct OverlayState {
    pub work_area: Rect,
    pub active_win: Option<Rect>,
    pub hidden: bool,
}

/// 确保窗口不抢焦点、不出现在 Alt+Tab、且鼠标完全穿透
pub fn setup_overlay_style(raw_hwnd: isize) {
    unsafe {
        let hwnd = HWND(raw_hwnd as *mut _);
        let ex = GetWindowLongW(hwnd, GWL_EXSTYLE);
        let flags = (WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE).0 as i32;
        SetWindowLongW(hwnd, GWL_EXSTYLE, ex | flags);
    }
}

fn get_work_area(scale: f64) -> Rect {
    let mut rc = RECT::default();
    unsafe {
        let _ = SystemParametersInfoW(
            SPI_GETWORKAREA,
            0,
            Some(&mut rc as *mut RECT as *mut _),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        );
    }
    Rect {
        x: rc.left as f64 / scale,
        y: rc.top as f64 / scale,
        w: (rc.right - rc.left) as f64 / scale,
        h: (rc.bottom - rc.top) as f64 / scale,
    }
}

fn is_fullscreen() -> bool {
    unsafe {
        if let Ok(state) = SHQueryUserNotificationState() {
            return state == QUNS_RUNNING_D3D_FULL_SCREEN || state == QUNS_PRESENTATION_MODE;
        }
    }
    false
}

fn get_active_window(own_hwnd: isize, scale: f64) -> Option<Rect> {
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.0.is_null() || hwnd.0 as isize == own_hwnd {
            return None;
        }
        if !IsWindowVisible(hwnd).as_bool() || IsIconic(hwnd).as_bool() {
            return None;
        }

        let mut cls = [0u16; 64];
        let len = GetClassNameW(hwnd, &mut cls);
        if len > 0 {
            let name = String::from_utf16_lossy(&cls[..len as usize]);
            if matches!(
                name.as_str(),
                "Progman" | "WorkerW" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd"
            ) {
                return None;
            }
        }

        let mut rc = RECT::default();
        let dwm_ok = DwmGetWindowAttribute(
            hwnd,
            DWMWA_EXTENDED_FRAME_BOUNDS,
            &mut rc as *mut RECT as *mut _,
            size_of::<RECT>() as u32,
        )
        .is_ok();

        if !dwm_ok && GetWindowRect(hwnd, &mut rc).is_err() {
            return None;
        }

        let w = (rc.right - rc.left) as f64 / scale;
        let h = (rc.bottom - rc.top) as f64 / scale;
        if w < 120.0 || h < 80.0 {
            return None;
        }

        Some(Rect {
            x: rc.left as f64 / scale,
            y: rc.top as f64 / scale,
            w,
            h,
        })
    }
}

pub fn poll_state(own_hwnd: isize, scale: f64) -> OverlayState {
    let work_area = get_work_area(scale);
    let hidden = is_fullscreen();
    let active_win = if hidden {
        None
    } else {
        get_active_window(own_hwnd, scale)
    };
    OverlayState {
        work_area,
        active_win,
        hidden,
    }
}
