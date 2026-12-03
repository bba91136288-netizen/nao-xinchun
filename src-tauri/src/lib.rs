use serde::Deserialize;
use std::time::Duration;
use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu},
    tray::TrayIconBuilder,
    Emitter, Manager, PhysicalPosition, PhysicalSize,
};

#[cfg(target_os = "windows")]
mod platform_win;
#[cfg(not(target_os = "windows"))]
mod platform_mac;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)]
struct InitSettings {
    scene: String,
    top_lanterns: bool,
    win_lanterns: bool,
    paused: bool,
}

#[tauri::command]
fn sync_settings(_settings: InitSettings) {
    // 预留：后续可用于同步前端保存的配置到托盘勾选状态
}

#[tauri::command]
fn set_click_through(app: tauri::AppHandle, ignore: bool) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_ignore_cursor_events(ignore);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![sync_settings, set_click_through])
        .setup(|app| {
            let win = app.get_webview_window("main").expect("main window missing");

            // 覆盖主显示器
            let (mon_x, mon_y, mon_w, mon_h, scale) = if let Some(mon) = win.primary_monitor()? {
                let p = mon.position();
                let s = mon.size();
                (p.x, p.y, s.width, s.height, mon.scale_factor())
            } else {
                (0, 0, 1920, 1080, 1.0)
            };

            let _ = win.set_position(PhysicalPosition::new(mon_x, mon_y));
            let _ = win.set_size(PhysicalSize::new(mon_w, mon_h));
            let _ = win.set_ignore_cursor_events(true);

            #[cfg(target_os = "windows")]
            let own_hwnd: isize = {
                use windows::Win32::Foundation::HWND;
                let hwnd = win.hwnd().map(|h| h.0 as isize).unwrap_or(0);
                if hwnd != 0 {
                    platform_win::setup_overlay_style(hwnd);
                }
                let _ = HWND(hwnd as *mut _);
                hwnd
            };

            // —— 构建系统托盘菜单 ——
            let scene_north = CheckMenuItem::with_id(app, "scene:north", "北方雪景", true, true, None::<&str>)?;
            let scene_south = CheckMenuItem::with_id(app, "scene:south", "南方青石巷", true, false, None::<&str>)?;

            let show_fc = MenuItem::with_id(app, "show:firecracker", "放挂鞭炮", true, None::<&str>)?;
            let show_lion = MenuItem::with_id(app, "show:lion", "舞狮过街", true, None::<&str>)?;
            let show_caishen = MenuItem::with_id(app, "show:caishen", "财神撒金币", true, None::<&str>)?;
            let show_games = MenuItem::with_id(app, "show:games", "童年游戏总动员", true, None::<&str>)?;
            let show_vendor = MenuItem::with_id(app, "show:vendor", "卖糖葫芦", true, None::<&str>)?;
            let show_sweeper = MenuItem::with_id(app, "show:sweeper", "扫街大爷", true, None::<&str>)?;
            let show_plow = MenuItem::with_id(app, "show:snowplow", "铲雪车清雪", true, None::<&str>)?;
            let show_fw = MenuItem::with_id(app, "show:fireworks", "烟花齐放", true, None::<&str>)?;
            let show_greet = MenuItem::with_id(app, "show:greet", "大人拜年", true, None::<&str>)?;
            let show_snow = MenuItem::with_id(app, "show:snowman", "堆雪人（北方）", true, None::<&str>)?;
            let show_rest = MenuItem::with_id(app, "show:rest", "测试久坐提醒", true, None::<&str>)?;
            let show_sub = Submenu::with_items(
                app,
                "立即表演",
                true,
                &[
                    &show_games,
                    &show_caishen,
                    &show_fc,
                    &show_lion,
                    &show_vendor,
                    &show_sweeper,
                    &show_plow,
                    &show_fw,
                    &show_greet,
                    &show_snow,
                    &show_rest,
                ],
            )?;

            let tog_top = CheckMenuItem::with_id(app, "toggle:top", "屏幕顶部灯笼", true, true, None::<&str>)?;
            let tog_win = CheckMenuItem::with_id(app, "toggle:win", "窗口顶部灯笼", true, true, None::<&str>)?;
            let tog_rest = CheckMenuItem::with_id(app, "toggle:rest", "久坐一小时提醒", true, true, None::<&str>)?;

            let fw_night = MenuItem::with_id(app, "fireworks:night", "烟花：仅夜间", true, None::<&str>)?;
            let fw_always = MenuItem::with_id(app, "fireworks:always", "烟花：全天", true, None::<&str>)?;
            let fw_off = MenuItem::with_id(app, "fireworks:off", "烟花：关闭", true, None::<&str>)?;
            let fw_sub = Submenu::with_items(app, "烟花设置", true, &[&fw_night, &fw_always, &fw_off])?;

            let act_q = MenuItem::with_id(app, "activity:quiet", "清静", true, None::<&str>)?;
            let act_n = MenuItem::with_id(app, "activity:normal", "正常", true, None::<&str>)?;
            let act_l = MenuItem::with_id(app, "activity:lively", "热闹", true, None::<&str>)?;
            let act_sub = Submenu::with_items(app, "热闹程度", true, &[&act_q, &act_n, &act_l])?;

            let tog_pause = CheckMenuItem::with_id(app, "toggle:pause", "暂停动画", true, false, None::<&str>)?;
            let reset_item = MenuItem::with_id(app, "reset", "重置小巷", true, None::<&str>)?;
            let about_item = MenuItem::with_id(app, "show:about", "关于作者 · 福禄观澜", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "退出闹新春", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[
                    &scene_north,
                    &scene_south,
                    &PredefinedMenuItem::separator(app)?,
                    &show_sub,
                    &PredefinedMenuItem::separator(app)?,
                    &tog_top,
                    &tog_win,
                    &tog_rest,
                    &fw_sub,
                    &act_sub,
                    &PredefinedMenuItem::separator(app)?,
                    &tog_pause,
                    &reset_item,
                    &about_item,
                    &quit_item,
                ],
            )?;

            let north_ref = scene_north.clone();
            let south_ref = scene_south.clone();

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("闹新春 - 桌面年味小巷");

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            tray_builder
                .on_menu_event(move |app, event| {
                    let id = event.id().as_ref();
                    if id == "quit" {
                        app.exit(0);
                        return;
                    }
                    if id == "scene:north" {
                        let _ = north_ref.set_checked(true);
                        let _ = south_ref.set_checked(false);
                    } else if id == "scene:south" {
                        let _ = north_ref.set_checked(false);
                        let _ = south_ref.set_checked(true);
                    }
                    let _ = app.emit("tray-action", id);
                })
                .build(app)?;

            // —— 后台线程轮询活动窗口位置 & 全屏状态 ——
            let handle = app.handle().clone();
            let _logical_w = mon_w as f64 / scale;
            let _logical_h = mon_h as f64 / scale;
            std::thread::spawn(move || {
                let mut prev = None;
                let mut tick = 0u32;
                loop {
                    #[cfg(target_os = "windows")]
                    let st = platform_win::poll_state(own_hwnd, scale);
                    #[cfg(not(target_os = "windows"))]
                    let st = platform_mac::poll_state(_logical_w, _logical_h);

                    tick = tick.wrapping_add(1);
                    if prev.as_ref() != Some(&st) || tick % 30 == 0 {
                        let _ = handle.emit("overlay-state", &st);
                        prev = Some(st);
                    }
                    std::thread::sleep(Duration::from_millis(33));
                }
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
