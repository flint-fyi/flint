fn main() {
    napi_build::setup();
    // Node.js unloads addons when a worker thread that loaded them exits, while tsrs's own threads keep running.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("linux") {
        println!("cargo:rustc-cdylib-link-arg=-Wl,-z,nodelete");
    }
}
