use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
};
use std::thread;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, Runtime,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

mod wake_word;

// Global state for wake word detection
static WAKE_WORD_RUNNING: std::sync::OnceLock<Arc<AtomicBool>> = std::sync::OnceLock::new();

fn get_wake_word_running() -> Arc<AtomicBool> {
    WAKE_WORD_RUNNING
        .get_or_init(|| Arc::new(AtomicBool::new(false)))
        .clone()
}

#[derive(Clone, serde::Serialize)]
struct AssistantState {
    status: String,
    connected: bool,
}

#[tauri::command]
fn get_assistant_state() -> AssistantState {
    AssistantState {
        status: "idle".to_string(),
        connected: false,
    }
}

#[tauri::command]
fn set_assistant_status(status: String) -> Result<(), String> {
    // TODO: Update tray icon based on status
    println!("Assistant status changed to: {}", status);
    Ok(())
}

#[tauri::command]
fn start_wake_word(app_handle: AppHandle, model_path: String) -> Result<(), String> {
    println!(
        "[WakeWord] start_wake_word command called with model_path: {}",
        model_path
    );

    let running = get_wake_word_running();

    // Check if already running
    if running.load(Ordering::Relaxed) {
        println!("[WakeWord] Already running, skipping");
        return Ok(());
    }

    running.store(true, Ordering::Relaxed);
    println!("[WakeWord] Starting wake word detection...");

    wake_word::start_wake_word_detection(app_handle, model_path, running)?;

    println!("[WakeWord] Detection started successfully");
    Ok(())
}

#[tauri::command]
fn stop_wake_word() -> Result<(), String> {
    let running = get_wake_word_running();
    wake_word::stop_wake_word_detection(running);
    Ok(())
}

#[tauri::command]
fn is_wake_word_running() -> bool {
    get_wake_word_running().load(Ordering::Relaxed)
}

// Test command to manually trigger wake word detection with default model
#[tauri::command]
fn test_wake_word(app_handle: AppHandle) -> Result<(), String> {
    let model_path =
        "/mnt/data/projects/plug-in-assistant/models/vosk-model-small-en-us-0.15".to_string();
    start_wake_word(app_handle, model_path)
}

// Conversation mode commands
#[tauri::command]
fn continue_conversation() -> Result<(), String> {
    wake_word::continue_conversation();
    Ok(())
}

#[tauri::command]
fn exit_conversation() -> Result<(), String> {
    wake_word::exit_conversation();
    Ok(())
}

#[tauri::command]
fn is_in_conversation() -> bool {
    wake_word::is_in_conversation()
}

fn create_tray_menu<R: Runtime>(app: &tauri::AppHandle<R>) -> Result<Menu<R>, tauri::Error> {
    let show = MenuItem::with_id(app, "show", "Show Assistant", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;

    Menu::with_items(app, &[&show, &settings, &quit])
}

fn setup_tray<R: Runtime>(app: &tauri::AppHandle<R>) -> Result<(), Box<dyn std::error::Error>> {
    let menu = create_tray_menu(app)?;

    let _tray = TrayIconBuilder::new()
        .icon(app.default_window_icon().unwrap().clone())
        .menu(&menu)
        .tooltip("Plug-In Assistant")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
            "settings" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                    let _ = window.emit("navigate", "/settings");
                }
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
        })
        .build(app)?;

    Ok(())
}

fn setup_global_shortcut<R: Runtime>(
    app: &tauri::AppHandle<R>,
) -> Result<(), Box<dyn std::error::Error>> {
    // Ctrl+Space to toggle assistant window
    let shortcut = Shortcut::new(Some(Modifiers::CONTROL), Code::Space);

    app.global_shortcut()
        .on_shortcut(shortcut, move |app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                if let Some(window) = app.get_webview_window("main") {
                    if window.is_visible().unwrap_or(false) {
                        let _ = window.hide();
                    } else {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
            }
        })?;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            // Set up system tray
            if let Err(e) = setup_tray(app.handle()) {
                eprintln!("Failed to setup tray: {}", e);
            }

            // Set up global shortcut
            if let Err(e) = setup_global_shortcut(app.handle()) {
                eprintln!("Failed to setup global shortcut: {}", e);
            }

            // Keep app running when window is closed
            let window = app.get_webview_window("main").unwrap();
            let window_clone = window.clone();
            window.on_window_event(move |event| {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window_clone.hide();
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_assistant_state,
            set_assistant_status,
            start_wake_word,
            stop_wake_word,
            is_wake_word_running,
            test_wake_word,
            continue_conversation,
            exit_conversation,
            is_in_conversation
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
