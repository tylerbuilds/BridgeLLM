use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use std::sync::{
    atomic::{AtomicBool, AtomicU8, Ordering},
    Arc, Mutex,
};
use std::thread;
use tauri::{AppHandle, Emitter};
use vosk::{Model, Recognizer};

/// Event emitted when wake word is detected
#[derive(Clone, serde::Serialize)]
pub struct WakeWordDetectedEvent {
    pub keyword: String,
    pub timestamp: u64,
}

/// Event emitted when voice command transcription is complete
#[derive(Clone, serde::Serialize)]
pub struct TranscriptionCompleteEvent {
    pub text: String,
    pub timestamp: u64,
}

const SAMPLE_RATE: u32 = 16000;
const WAKE_WORDS: &[&str] = &["computer", "hey computer", "ok computer"];

/// State machine for listening
/// 0 = Waiting for wake word
/// 1 = Capturing voice command (after wake word)
/// 2 = Processing/finalizing
const STATE_WAITING: u8 = 0;
const STATE_CAPTURING: u8 = 1;
const STATE_PROCESSING: u8 = 2;

/// Timeout for voice capture (5 seconds of speech max)
const CAPTURE_TIMEOUT_MS: u64 = 5000;
/// Silence timeout - stop capturing after this much silence (1.5 seconds)
const SILENCE_TIMEOUT_MS: u64 = 1500;

/// Start wake word detection in a background thread
pub fn start_wake_word_detection(
    app_handle: AppHandle,
    model_path: String,
    running: Arc<AtomicBool>,
) -> Result<(), String> {
    let app = app_handle.clone();
    let is_running = running.clone();

    thread::spawn(move || {
        if let Err(e) = run_detection_loop(app, model_path, is_running) {
            eprintln!("[WakeWord] Detection error: {}", e);
        }
    });

    Ok(())
}

fn run_detection_loop(
    app: AppHandle,
    model_path: String,
    running: Arc<AtomicBool>,
) -> Result<(), String> {
    println!("[WakeWord] Loading Vosk model from: {}", model_path);

    // Load Vosk model
    let model = Model::new(&model_path)
        .ok_or_else(|| format!("Failed to load Vosk model from {}", model_path))?;

    println!("[WakeWord] Model loaded, creating recognizer...");

    // Create recognizer
    let mut recognizer = Recognizer::new(&model, SAMPLE_RATE as f32)
        .ok_or("Failed to create Vosk recognizer")?;

    // Enable partial results for faster wake word detection
    recognizer.set_partial_words(true);

    println!("[WakeWord] Recognizer ready, setting up audio...");

    // Set up audio capture
    let host = cpal::default_host();
    let device = host
        .default_input_device()
        .ok_or("No input device available")?;

    println!("[WakeWord] Using audio device: {:?}", device.name());

    let config = cpal::StreamConfig {
        channels: 1,
        sample_rate: cpal::SampleRate(SAMPLE_RATE),
        buffer_size: cpal::BufferSize::Default,
    };

    // Shared state for audio processing
    let recognizer = Arc::new(Mutex::new(recognizer));
    let recognizer_clone = recognizer.clone();
    let app_clone = app.clone();
    let running_clone = running.clone();

    // State machine: 0=waiting for wake word, 1=capturing speech, 2=processing
    let state = Arc::new(AtomicU8::new(STATE_WAITING));
    let state_clone = state.clone();

    // Track timing for timeouts
    let capture_start = Arc::new(Mutex::new(std::time::Instant::now()));
    let capture_start_clone = capture_start.clone();
    let last_speech = Arc::new(Mutex::new(std::time::Instant::now()));
    let last_speech_clone = last_speech.clone();

    // Accumulated transcription after wake word
    let captured_text = Arc::new(Mutex::new(String::new()));
    let captured_text_clone = captured_text.clone();

    // Track last detection time to avoid rapid-fire detections
    let last_detection = Arc::new(Mutex::new(std::time::Instant::now()));
    let last_detection_clone = last_detection.clone();

    // Create the input stream
    let stream = device
        .build_input_stream(
            &config,
            move |data: &[f32], _: &cpal::InputCallbackInfo| {
                if !running_clone.load(Ordering::Relaxed) {
                    return;
                }

                // Convert f32 samples to i16
                let samples: Vec<i16> = data
                    .iter()
                    .map(|&s| (s * 32767.0) as i16)
                    .collect();

                let mut rec = recognizer_clone.lock().unwrap();
                let current_state = state_clone.load(Ordering::Relaxed);

                // Process audio
                match rec.accept_waveform(&samples) {
                    Ok(vosk::DecodingState::Running) => {
                        let partial = rec.partial_result().partial;

                        if current_state == STATE_WAITING {
                            // Looking for wake word
                            if !partial.is_empty() {
                                if let Some(wake_word) = check_for_wake_word_match(&partial) {
                                    // Check cooldown
                                    let mut last = last_detection_clone.lock().unwrap();
                                    if last.elapsed() < std::time::Duration::from_secs(2) {
                                        return;
                                    }
                                    *last = std::time::Instant::now();

                                    println!("[WakeWord] Wake word detected: '{}' in: {}", wake_word, partial);

                                    // Emit wake word event
                                    let event = WakeWordDetectedEvent {
                                        keyword: "Computer".to_string(),
                                        timestamp: std::time::SystemTime::now()
                                            .duration_since(std::time::UNIX_EPOCH)
                                            .unwrap()
                                            .as_millis() as u64,
                                    };
                                    let _ = app_clone.emit("wake-word-detected", event);

                                    // Emit listening event
                                    let _ = app_clone.emit("voice-capture-started", ());

                                    // Transition to capturing state
                                    state_clone.store(STATE_CAPTURING, Ordering::Relaxed);
                                    *capture_start_clone.lock().unwrap() = std::time::Instant::now();
                                    *last_speech_clone.lock().unwrap() = std::time::Instant::now();

                                    // Clear captured text and reset recognizer for fresh capture
                                    captured_text_clone.lock().unwrap().clear();

                                    println!("[WakeWord] Now listening for voice command...");
                                }
                            }
                        } else if current_state == STATE_CAPTURING {
                            // Capturing speech after wake word
                            if !partial.is_empty() {
                                // Update last speech time (we're hearing something)
                                *last_speech_clone.lock().unwrap() = std::time::Instant::now();
                            }

                            // Check for capture timeout
                            let elapsed = capture_start_clone.lock().unwrap().elapsed();
                            let silence_elapsed = last_speech_clone.lock().unwrap().elapsed();

                            if elapsed.as_millis() as u64 > CAPTURE_TIMEOUT_MS {
                                println!("[WakeWord] Capture timeout reached");
                                state_clone.store(STATE_PROCESSING, Ordering::Relaxed);
                            } else if silence_elapsed.as_millis() as u64 > SILENCE_TIMEOUT_MS &&
                                      elapsed.as_millis() > 500 {  // Min 500ms of capture
                                println!("[WakeWord] Silence detected, finishing capture");
                                state_clone.store(STATE_PROCESSING, Ordering::Relaxed);
                            }
                        }
                    }
                    Ok(vosk::DecodingState::Finalized) => {
                        if let Some(result) = rec.result().single() {
                            if !result.text.is_empty() {
                                if current_state == STATE_WAITING {
                                    // Still looking for wake word in final results
                                    if let Some(wake_word) = check_for_wake_word_match(&result.text) {
                                        let mut last = last_detection_clone.lock().unwrap();
                                        if last.elapsed() >= std::time::Duration::from_secs(2) {
                                            *last = std::time::Instant::now();

                                            println!("[WakeWord] Wake word detected (final): '{}' in: {}", wake_word, result.text);

                                            let event = WakeWordDetectedEvent {
                                                keyword: "Computer".to_string(),
                                                timestamp: std::time::SystemTime::now()
                                                    .duration_since(std::time::UNIX_EPOCH)
                                                    .unwrap()
                                                    .as_millis() as u64,
                                            };
                                            let _ = app_clone.emit("wake-word-detected", event);
                                            let _ = app_clone.emit("voice-capture-started", ());

                                            state_clone.store(STATE_CAPTURING, Ordering::Relaxed);
                                            *capture_start_clone.lock().unwrap() = std::time::Instant::now();
                                            *last_speech_clone.lock().unwrap() = std::time::Instant::now();
                                            captured_text_clone.lock().unwrap().clear();

                                            println!("[WakeWord] Now listening for voice command...");
                                        }
                                    }
                                } else if current_state == STATE_CAPTURING {
                                    // Accumulate transcribed text (strip wake word if present)
                                    let text = strip_wake_word(&result.text);
                                    if !text.is_empty() {
                                        let mut captured = captured_text_clone.lock().unwrap();
                                        if !captured.is_empty() {
                                            captured.push(' ');
                                        }
                                        captured.push_str(&text);
                                        println!("[WakeWord] Captured: {}", text);
                                        *last_speech_clone.lock().unwrap() = std::time::Instant::now();
                                    }
                                }
                            }
                        }
                    }
                    Ok(vosk::DecodingState::Failed) => {
                        // Recognition failed, continue
                    }
                    Err(e) => {
                        eprintln!("[WakeWord] Waveform processing error: {:?}", e);
                    }
                }

                // Handle processing state - send transcription
                if state_clone.load(Ordering::Relaxed) == STATE_PROCESSING {
                    let captured = captured_text_clone.lock().unwrap().trim().to_string();

                    if !captured.is_empty() {
                        println!("[WakeWord] Transcription complete: {}", captured);

                        let event = TranscriptionCompleteEvent {
                            text: captured,
                            timestamp: std::time::SystemTime::now()
                                .duration_since(std::time::UNIX_EPOCH)
                                .unwrap()
                                .as_millis() as u64,
                        };
                        let _ = app_clone.emit("transcription-complete", event);
                    } else {
                        println!("[WakeWord] No speech captured");
                        let _ = app_clone.emit("voice-capture-cancelled", ());
                    }

                    // Reset to waiting state
                    captured_text_clone.lock().unwrap().clear();
                    state_clone.store(STATE_WAITING, Ordering::Relaxed);
                    println!("[WakeWord] Back to waiting for wake word...");
                }
            },
            move |err| {
                eprintln!("[WakeWord] Audio stream error: {}", err);
            },
            None,
        )
        .map_err(|e| format!("Failed to build input stream: {}", e))?;

    // Start the stream
    stream
        .play()
        .map_err(|e| format!("Failed to start audio stream: {}", e))?;

    println!("[WakeWord] Listening for wake word 'Computer'...");

    // Emit ready event
    let _ = app.emit("wake-word-started", ());

    // Keep the thread alive while running
    while running.load(Ordering::Relaxed) {
        thread::sleep(std::time::Duration::from_millis(100));
    }

    println!("[WakeWord] Stopping...");
    drop(stream);

    let _ = app.emit("wake-word-stopped", ());

    Ok(())
}

/// Check if text contains a wake word and return which one
fn check_for_wake_word_match(text: &str) -> Option<&'static str> {
    let text_lower = text.to_lowercase();
    for wake_word in WAKE_WORDS {
        if text_lower.contains(wake_word) {
            return Some(wake_word);
        }
    }
    None
}

/// Strip wake word from the beginning of text
fn strip_wake_word(text: &str) -> String {
    let text_lower = text.to_lowercase();
    let mut result = text.to_string();

    // Try to remove wake words from the beginning
    for wake_word in WAKE_WORDS {
        if text_lower.starts_with(wake_word) {
            result = text[wake_word.len()..].trim().to_string();
            break;
        }
        // Also check for wake word anywhere and remove it
        if let Some(pos) = text_lower.find(wake_word) {
            result = format!("{}{}", &text[..pos], &text[pos + wake_word.len()..]).trim().to_string();
            break;
        }
    }

    result
}

/// Stop wake word detection
pub fn stop_wake_word_detection(running: Arc<AtomicBool>) {
    running.store(false, Ordering::Relaxed);
}
