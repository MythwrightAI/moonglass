# Crates fetched for the GPUI contestant

The owner approved fetching GPUI's crates for the engines experiment (2026-12-13). This is every crate that came into
this machine's cargo cache for it: the cache's `.crate` files listed before the first fetch and after the last, and
the difference read here, each licence from the crate's own `Cargo.toml`. 266 crates in all.

- **Windows** (141): what `cargo info gpui`, `cargo info gpui_platform` and `cargo fetch --target x86_64-pc-windows-gnu`
  brought for `gpui` 0.3.0 and `gpui_platform` 0.3.0 (the newest published, both Apache-2.0).
- **other** (125): the rest of the lockfile, for Linux, macOS and the web. `cargo zigbuild` asks `cargo metadata`
  first, and that needs every package the lockfile names, whatever the target. These are still GPUI's own
  dependencies; none was asked for by name.

Two of them are MPL-2.0 (`cbindgen` and `dwrote`, both among the "other"); the rest are permissive (MIT, Apache-2.0, BSD,
Zlib, Unicode-3.0, Unlicense, CC0) or offer one.

## The build

It did not build for Windows from Linux, and was not pursued further (the owner's word: say so and stop).

1. `gpui` 0.3.0's build script embeds a Windows manifest with `embed-resource` (the `windows-manifest` feature, which
   `gpui_platform` turns on for every Windows target). For `x86_64-pc-windows-gnu` that runs
   `x86_64-w64-mingw32-windres`, which is not on this machine: `NotAttempted("x86_64-w64-mingw32-windres")`.
2. Behind it, `gpui_renderer_d3d11` 0.3.0's build script compiles its HLSL shaders with `fxc.exe`, which only runs on
   Windows. A release build for Windows on any other host panics unless `GPUI_SHADERS_DIR` names the `.cso` files from
   a build made on Windows; a debug build gets empty placeholders, and its program "cannot create a D3D11 renderer".
   GPUI's renderer on Windows is Direct3D 11 only (its wgpu renderer is for Linux).

So a Windows build of a GPUI app needs a Windows machine (or its shaders and a resource compiler brought from one).

| Crate | Version | Licence | For |
|---|---|---|---|
| accesskit | 0.24.1 | MIT OR Apache-2.0 | Windows |
| accesskit_consumer | 0.38.0 | MIT OR Apache-2.0 | Windows |
| accesskit_macos | 0.26.3 | MIT OR Apache-2.0 | other |
| accesskit_windows | 0.34.0 | MIT OR Apache-2.0 | Windows |
| addr2line | 0.27.1 | Apache-2.0 OR MIT | Windows |
| aes | 0.9.4 | MIT OR Apache-2.0 | other |
| aligned | 0.4.3 | MIT OR Apache-2.0 | Windows |
| aligned-vec | 0.6.4 | MIT | Windows |
| android_system_properties | 0.1.7 | MIT OR Apache-2.0 | other |
| arg_enum_proc_macro | 0.3.4 | MIT | Windows |
| arrayvec | 0.7.9 | MIT OR Apache-2.0 | Windows |
| as-slice | 0.2.1 | MIT OR Apache-2.0 | Windows |
| ashpd | 0.14.3 | MIT | other |
| async-executor | 1.14.1 | Apache-2.0 OR MIT | other |
| async-fs | 2.3.0 | Apache-2.0 OR MIT | other |
| async-io | 2.6.0 | Apache-2.0 OR MIT | other |
| async-lock | 3.5.0 | Apache-2.0 OR MIT | other |
| async-net | 2.0.0 | Apache-2.0 OR MIT | other |
| async-process | 2.6.0 | Apache-2.0 OR MIT | other |
| async-signal | 0.2.15 | Apache-2.0 OR MIT | other |
| async-task | 4.8.0 | Apache-2.0 OR MIT | Windows |
| av-scenechange | 0.14.1 | MIT | Windows |
| av1-grain | 0.2.5 | BSD-2-Clause | Windows |
| avif-serialize | 0.8.9 | BSD-3-Clause | Windows |
| backtrace | 0.3.77 | MIT OR Apache-2.0 | Windows |
| bit-vec | 0.10.2 | Apache-2.0 OR MIT | other |
| bit_field | 0.10.4 | MIT OR Apache-2.0 | Windows |
| block-buffer | 0.12.2 | MIT OR Apache-2.0 | other |
| block-padding | 0.4.2 | MIT OR Apache-2.0 | other |
| block2 | 0.5.1 | MIT | other |
| blocking | 1.7.0 | Apache-2.0 OR MIT | other |
| built | 0.8.1 | MIT | Windows |
| bumpalo | 3.20.4 | MIT OR Apache-2.0 | Windows |
| byteorder | 1.5.1 | Unlicense OR MIT | Windows |
| bytes | 1.12.2 | MIT | Windows |
| calloop | 0.14.5 | MIT | other |
| cbc | 0.2.1 | MIT OR Apache-2.0 | other |
| cbindgen | 0.28.0 | MPL-2.0 | other |
| cc | 1.14.0 | MIT OR Apache-2.0 | Windows |
| color_quant | 1.1.0 | MIT | Windows |
| console_error_panic_hook | 0.1.7 | Apache-2.0/MIT | other |
| convert_case | 0.10.0 | MIT | Windows |
| core-graphics | 0.24.0 | MIT OR Apache-2.0 | other |
| core-text | 21.0.0 | MIT OR Apache-2.0 | other |
| cpufeatures | 0.3.2 | MIT OR Apache-2.0 | other |
| ctor | 1.0.14 | Apache-2.0 OR MIT | other |
| ctutils | 0.4.9 | Apache-2.0 OR MIT | other |
| dwrote | 0.11.5 | MPL-2.0 | other |
| embed-resource | 3.0.12 | MIT | Windows |
| endi | 1.1.1 | MIT | other |
| equator | 0.4.2 | MIT | Windows |
| equator-macro | 0.4.2 | MIT | Windows |
| etagere | 0.2.15 | MIT/Apache-2.0 | Windows |
| exr | 1.74.3 | BSD-3-Clause | Windows |
| fax | 0.2.7 | MIT | Windows |
| find-msvc-tools | 0.1.18 | MIT OR Apache-2.0 | Windows |
| flate2 | 1.1.11 | MIT OR Apache-2.0 | Windows |
| float-ord | 0.3.2 | MIT / Apache-2.0 | other |
| flume | 0.12.0 | Apache-2.0/MIT | Windows |
| font-types | 0.12.7 | MIT OR Apache-2.0 | Windows |
| fontconfig-parser | 0.5.9 | MIT | other |
| fontdb | 0.24.0 | MIT | Windows |
| freetype-sys | 0.20.1 | MIT | other |
| futures-lite | 2.7.0 | Apache-2.0 OR MIT | other |
| getrandom | 0.4.4 | MIT OR Apache-2.0 | Windows |
| gif | 0.14.2 | MIT OR Apache-2.0 | Windows |
| gimli | 0.34.1 | MIT OR Apache-2.0 | Windows |
| glow | 0.18.0 | MIT OR Apache-2.0 OR Zlib | other |
| glutin_wgl_sys | 0.6.1 | Apache-2.0 | other |
| gl_generator | 0.14.0 | Apache-2.0 | other |
| gpui | 0.3.0 | Apache-2.0 | Windows |
| gpui-macros | 0.3.0 | Apache-2.0 | Windows |
| gpui_derive_refineable | 0.3.0 | Apache-2.0 | Windows |
| gpui_http_client | 0.3.0 | Apache-2.0 | Windows |
| gpui_platform | 0.3.0 | Apache-2.0 | Windows |
| gpui_platform_apple | 0.3.0 | Apache-2.0 | other |
| gpui_platform_ios | 0.3.0 | Apache-2.0 | other |
| gpui_platform_linux | 0.3.0 | Apache-2.0 | other |
| gpui_platform_macos | 0.3.0 | Apache-2.0 | other |
| gpui_platform_web | 0.3.0 | Apache-2.0 | other |
| gpui_platform_windows | 0.3.0 | Apache-2.0 | Windows |
| gpui_refineable | 0.3.0 | Apache-2.0 | Windows |
| gpui_renderer_d3d11 | 0.3.0 | Apache-2.0 | Windows |
| gpui_renderer_wgpu | 0.3.0 | Apache-2.0 | other |
| gpui_scheduler | 0.3.0 | Apache-2.0 | Windows |
| gpui_shared_string | 0.3.0 | Apache-2.0 | Windows |
| gpui_sum_tree | 0.3.0 | Apache-2.0 | Windows |
| gpui_util | 0.3.0 | Apache-2.0 | Windows |
| harfrust | 0.12.0 | MIT | Windows |
| hashbrown | 0.17.2 | MIT OR Apache-2.0 | Windows |
| heapless | 0.9.4 | MIT OR Apache-2.0 | Windows |
| hermit-abi | 0.5.3 | MIT OR Apache-2.0 | other |
| hkdf | 0.13.0 | MIT OR Apache-2.0 | other |
| http | 1.6.0 | MIT OR Apache-2.0 | Windows |
| hybrid-array | 0.4.16 | MIT OR Apache-2.0 | other |
| icu_locale_fallback | 2.4.0 | Unicode-3.0 | Windows |
| icu_locale_fallback_data | 2.4.0 | Unicode-3.0 | Windows |
| icu_segmenter | 2.4.0 | Unicode-3.0 | Windows |
| icu_segmenter_data | 2.4.0 | Unicode-3.0 | Windows |
| image-webp | 0.2.5 | MIT OR Apache-2.0 | Windows |
| imgref | 1.12.3 | CC0-1.0 OR Apache-2.0 | Windows |
| indexmap | 2.15.0 | Apache-2.0 OR MIT | Windows |
| interpolate_name | 0.2.4 | MIT | other |
| inventory | 0.3.25 | MIT OR Apache-2.0 | Windows |
| jiff | 0.2.46 | Unlicense OR MIT | Windows |
| jiff-core | 0.1.8 | Unlicense OR MIT | Windows |
| jiff-static | 0.2.46 | Unlicense OR MIT | Windows |
| khronos_api | 3.1.0 | Apache-2.0 | other |
| lebe | 0.5.3 | BSD-3-Clause | Windows |
| libfuzzer-sys | 0.4.13 | (MIT OR Apache-2.0) AND NCSA | other |
| link-section | 0.19.4 | Apache-2.0 OR MIT | other |
| linktime-proc-macro | 0.2.3 | Apache-2.0 OR MIT | other |
| litrs | 1.1.0 | MIT OR Apache-2.0 | other |
| loop9 | 0.1.5 | MIT | Windows |
| lyon_geom | 1.0.20 | MIT OR Apache-2.0 | Windows |
| lyon_path | 1.0.19 | MIT OR Apache-2.0 | Windows |
| mac-notification-sys | 0.6.16 | MIT/Apache-2.0 | other |
| macro_rules_attribute | 0.2.3 | Apache-2.0 OR MIT OR Zlib | other |
| macro_rules_attribute-proc_macro | 0.2.3 | Apache-2.0 OR MIT OR Zlib | other |
| maybe-rayon | 0.1.1 | MIT | Windows |
| md-5 | 0.11.0 | MIT OR Apache-2.0 | other |
| memchr | 2.8.4 | Unlicense OR MIT | Windows |
| memmap2 | 0.9.12 | MIT OR Apache-2.0 | Windows |
| mio | 1.2.6 | MIT | other |
| moxcms | 0.8.2 | BSD-3-Clause OR Apache-2.0 | Windows |
| multiversion | 0.8.1 | MIT OR Apache-2.0 | Windows |
| multiversion-macros | 0.8.1 | MIT OR Apache-2.0 | Windows |
| naga | 31.0.1 | MIT OR Apache-2.0 | other |
| naga-types | 31.0.1 | MIT OR Apache-2.0 | other |
| nom | 8.0.0 | MIT | Windows |
| noop_proc_macro | 0.3.0 | MIT | Windows |
| notify-rust | 4.19.0 | MIT OR Apache-2.0 | other |
| num-bigint-dig | 0.9.1 | MIT/Apache-2.0 | other |
| num_cpus | 1.17.0 | MIT OR Apache-2.0 | Windows |
| objc-sys | 0.3.5 | MIT | other |
| objc2 | 0.5.3 | MIT | other |
| objc2-app-kit | 0.2.2 | MIT | other |
| objc2-core-data | 0.2.2 | MIT | other |
| objc2-core-image | 0.2.2 | MIT | other |
| objc2-core-video | 0.3.2 | Zlib OR Apache-2.0 OR MIT | other |
| objc2-foundation | 0.2.2 | MIT | other |
| objc2-metal | 0.2.2 | MIT | other |
| objc2-metal | 0.3.2 | Zlib OR Apache-2.0 OR MIT | other |
| objc2-quartz-core | 0.2.2 | MIT | other |
| objc2-security | 0.3.2 | Zlib OR Apache-2.0 OR MIT | other |
| objc2-uniform-type-identifiers | 0.3.2 | Zlib OR Apache-2.0 OR MIT | other |
| oo7 | 0.7.3 | MIT | other |
| ordered-float | 5.5.1 | MIT | other |
| ordered-stream | 0.2.0 | MIT OR Apache-2.0 | other |
| paste | 1.0.15 | MIT OR Apache-2.0 | Windows |
| pastey | 0.1.1 | MIT OR Apache-2.0 | Windows |
| pastey | 0.2.3 | MIT OR Apache-2.0 | other |
| pathfinder_geometry | 0.5.1 | MIT/Apache-2.0 | other |
| pathfinder_simd | 0.5.7 | MIT OR Apache-2.0 | other |
| pin-project | 1.2.0 | Apache-2.0 OR MIT | Windows |
| pin-project-internal | 1.2.0 | Apache-2.0 OR MIT | Windows |
| piper | 0.2.5 | MIT OR Apache-2.0 | other |
| polling | 3.12.0 | Apache-2.0 OR MIT | other |
| profiling-procmacros | 1.0.18 | MIT OR Apache-2.0 | Windows |
| pxfm | 0.2.1 | BSD-3-Clause OR Apache-2.0 | Windows |
| qoi | 0.4.1 | MIT/Apache-2.0 | Windows |
| r-efi | 7.2.0 | MIT OR Apache-2.0 OR LGPL-2.1-or-later | other |
| range-alloc | 0.1.5 | MIT OR Apache-2.0 | other |
| rangemap | 1.9.0 | MIT/Apache-2.0 | other |
| rav1e | 0.8.1 | BSD-2-Clause | Windows |
| ravif | 0.13.0 | BSD-3-Clause | Windows |
| raw-window-metal | 1.1.0 | MIT OR Apache-2.0 | other |
| resvg | 0.49.0 | Apache-2.0 OR MIT | Windows |
| roxmltree | 0.21.3 | MIT OR Apache-2.0 | Windows |
| rustc-hash | 2.1.4 | Apache-2.0 OR MIT | Windows |
| schemars | 1.2.3 | MIT | Windows |
| schemars_derive | 1.2.3 | MIT | Windows |
| seahash | 4.1.0 | MIT | Windows |
| serde | 1.0.230 | MIT OR Apache-2.0 | Windows |
| serde_bytes | 0.11.19 | MIT OR Apache-2.0 | other |
| serde_core | 1.0.230 | MIT OR Apache-2.0 | Windows |
| serde_derive | 1.0.230 | MIT OR Apache-2.0 | Windows |
| serde_derive_internals | 0.30.0 | MIT OR Apache-2.0 | Windows |
| serde_repr | 0.1.21 | MIT OR Apache-2.0 | other |
| sha1_smol | 1.0.1 | BSD-3-Clause | Windows |
| signal-hook-registry | 1.4.9 | MIT OR Apache-2.0 | other |
| simd_helpers | 0.1.1 | MIT | Windows |
| siphasher | 1.0.5 | MIT OR Apache-2.0 | Windows |
| smallvec | 1.16.6 | MIT OR Apache-2.0 | Windows |
| smol | 2.0.2 | Apache-2.0 OR MIT | other |
| smol_str | 0.3.7 | MIT OR Apache-2.0 | Windows |
| socket2 | 0.6.7 | MIT OR Apache-2.0 | other |
| spin | 0.10.1 | MIT | Windows |
| strum | 0.28.0 | MIT | Windows |
| svgtypes | 0.16.2 | Apache-2.0 OR MIT | Windows |
| svg_fmt | 0.4.5 | MIT/Apache-2.0 | Windows |
| sysinfo | 0.31.4 | MIT | Windows |
| taffy | 0.16.1 | MIT | Windows |
| tauri-winrt-notification | 0.8.1 | MIT OR Apache-2.0 | other |
| tiff | 0.11.3 | MIT | Windows |
| tokio | 1.54.2 | MIT | other |
| toml-1.2.3+spec | 1.1.0 | MIT OR Apache-2.0 | Windows |
| toml_parser-1.1.7+spec | 1.1.0 | MIT OR Apache-2.0 | Windows |
| tracing-attributes | 0.1.32 | MIT | other |
| tracing-core | 0.1.37 | MIT | other |
| uds_windows | 1.2.1 | MIT | other |
| unicode-properties | 0.1.3 | MIT/Apache-2.0 | other |
| unicode-script | 0.5.9 | MIT OR Apache-2.0 | Windows |
| unicode-segmentation | 1.14.0 | MIT OR Apache-2.0 | Windows |
| unicode-vo | 0.1.0 | MIT/Apache-2.0 | Windows |
| usvg | 0.49.0 | Apache-2.0 OR MIT | Windows |
| uuid | 1.29.3 | Apache-2.0 OR MIT | Windows |
| vswhom | 0.1.0 | MIT | other |
| vswhom-sys | 0.1.3 | MIT | other |
| v_frame | 0.3.9 | BSD-2-Clause | Windows |
| waker-fn | 1.2.0 | Apache-2.0 OR MIT | Windows |
| walkdir | 2.5.1 | Unlicense/MIT | other |
| wgpu | 31.0.1 | MIT OR Apache-2.0 | other |
| wgpu-core | 31.0.1 | MIT OR Apache-2.0 | other |
| wgpu-core-deps-apple | 31.0.1 | MIT OR Apache-2.0 | other |
| wgpu-core-deps-emscripten | 31.0.1 | MIT OR Apache-2.0 | other |
| wgpu-core-deps-linux-android-bsd | 31.0.1 | MIT OR Apache-2.0 | other |
| wgpu-core-deps-wasm | 31.0.1 | MIT OR Apache-2.0 | other |
| wgpu-core-deps-windows | 31.0.1 | MIT OR Apache-2.0 | other |
| wgpu-hal | 31.0.1 | MIT OR Apache-2.0 | other |
| wgpu-naga-bridge | 31.0.1 | MIT OR Apache-2.0 | other |
| wgpu-sync | 31.0.1 | MIT OR Apache-2.0 | other |
| wgpu-types | 31.0.1 | MIT OR Apache-2.0 | other |
| which | 8.0.7 | MIT | Windows |
| windows | 0.57.0 | MIT OR Apache-2.0 | Windows |
| windows | 0.61.3 | MIT OR Apache-2.0 | Windows |
| windows-capture | 1.5.0 | MIT | Windows |
| windows-collections | 0.2.0 | MIT OR Apache-2.0 | Windows |
| windows-core | 0.57.0 | MIT OR Apache-2.0 | Windows |
| windows-core | 0.61.2 | MIT OR Apache-2.0 | Windows |
| windows-future | 0.2.1 | MIT OR Apache-2.0 | Windows |
| windows-implement | 0.57.0 | MIT OR Apache-2.0 | Windows |
| windows-interface | 0.57.0 | MIT OR Apache-2.0 | Windows |
| windows-link | 0.1.3 | MIT OR Apache-2.0 | Windows |
| windows-link | 0.101.0 | MIT OR Apache-2.0 | other |
| windows-numerics | 0.2.0 | MIT OR Apache-2.0 | Windows |
| windows-registry | 0.6.1 | MIT OR Apache-2.0 | Windows |
| windows-result | 0.1.2 | MIT OR Apache-2.0 | Windows |
| windows-result | 0.3.4 | MIT OR Apache-2.0 | Windows |
| windows-strings | 0.4.2 | MIT OR Apache-2.0 | Windows |
| windows-sys | 0.101.0 | MIT OR Apache-2.0 | other |
| windows-threading | 0.1.0 | MIT OR Apache-2.0 | Windows |
| winreg | 0.56.0 | MIT | other |
| wio | 0.2.2 | MIT/Apache-2.0 | other |
| xcb | 1.7.1 | MIT | other |
| xmlwriter | 0.1.0 | MIT | Windows |
| y4m | 0.8.0 | MIT | Windows |
| yazi | 0.2.2 | Apache-2.0 OR MIT | other |
| yeslogic-fontconfig-sys | 6.0.2 | MIT | other |
| zbus | 6.6.0 | MIT | other |
| zbus_macros | 6.6.0 | MIT | other |
| zbus_utils | 6.2.0 | MIT | other |
| zcheapstr | 1.4.0 | MIT | other |
| zed-font-kit | 0.3.0 | MIT OR Apache-2.0 | other |
| zed-scap | 0.3.0 | MIT | Windows |
| zerocopy | 0.8.66 | BSD-2-Clause OR Apache-2.0 OR MIT | Windows |
| zerocopy-derive | 0.8.66 | BSD-2-Clause OR Apache-2.0 OR MIT | Windows |
| zeroize | 1.9.2 | Apache-2.0 OR MIT | other |
| zeroize_derive | 1.5.0 | Apache-2.0 OR MIT | other |
| zgvariant | 2.0.0 | MIT | other |
| zgvariant_derive | 2.0.0 | MIT | other |
| zlib-rs | 0.6.9 | Zlib | Windows |
| zocket | 0.2.1 | MIT | other |
| zruntime | 0.2.5 | MIT | other |
| zune-core | 0.5.4 | MIT OR Apache-2.0 OR Zlib | Windows |
| zune-inflate | 0.2.54 | MIT OR Apache-2.0 OR Zlib | Windows |
