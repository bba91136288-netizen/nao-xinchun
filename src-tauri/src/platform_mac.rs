use serde::Serialize;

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

pub fn setup_overlay_style(_raw_hwnd: isize) {}

pub fn poll_state(screen_w: f64, screen_h: f64) -> OverlayState {
    OverlayState {
        work_area: Rect {
            x: 0.0,
            y: 25.0,
            w: screen_w,
            h: (screen_h - 85.0).max(100.0),
        },
        active_win: None,
        hidden: false,
    }
}
