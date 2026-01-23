fn main() {
    // Add library search path for Vosk
    let manifest_dir = std::env::var("CARGO_MANIFEST_DIR").unwrap();
    println!("cargo:rustc-link-search=native={}/lib", manifest_dir);

    // Set rpath so the binary can find libvosk.so at runtime
    println!("cargo:rustc-link-arg=-Wl,-rpath,$ORIGIN/lib");

    tauri_build::build()
}
