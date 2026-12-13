#!/bin/sh
# Builds moonglass-window.exe for Windows from Linux, as Mythwright's window is packaged for Windows: cargo-zigbuild
# for x86_64-pc-windows-gnu, offline, with the crates already in cargo's cache. It writes a folder with the program and
# WebView2Loader.dll beside it (how the program finds Windows' WebView2 runtime), and a zip of that folder:
#
#   desktop/target/windows/moonglass-window/{moonglass-window.exe, WebView2Loader.dll, README.txt}
#   desktop/target/windows/moonglass-window-<version>-windows-x64.zip
#
# Nothing is fetched. It needs the Rust target x86_64-pc-windows-gnu, zig (ZIG, else on the PATH or ~/.local/bin),
# and cargo-zigbuild (ZIGBUILD_BIN names the folder it is in, else on the PATH).
#
#   desktop/build-windows.sh            build, then write the folder and the zip
#   desktop/build-windows.sh --copy DIR also copy the folder's contents to DIR (a folder on the Windows side)
set -eu
here=$(cd "$(dirname "$0")" && pwd)
target=x86_64-pc-windows-gnu
copy=""
[ "${1:-}" = --copy ] && copy=${2:?--copy needs the folder to copy to}

[ -n "${ZIGBUILD_BIN:-}" ] && PATH=$ZIGBUILD_BIN:$PATH
[ -d "$HOME/.local/bin" ] && PATH=$PATH:$HOME/.local/bin
export PATH
command -v cargo-zigbuild >/dev/null || { echo "build-windows: cargo-zigbuild is not on the PATH; set ZIGBUILD_BIN to its folder." >&2; exit 1; }
command -v "${ZIG:-zig}" >/dev/null || { echo "build-windows: zig is not on the PATH; set ZIG to it." >&2; exit 1; }
rustup target list --installed --toolchain "${RUSTUP_TOOLCHAIN:-stable}" 2>/dev/null | grep -qx "$target" \
  || { echo "build-windows: the Rust target $target is not installed for the ${RUSTUP_TOOLCHAIN:-stable} toolchain." >&2; exit 1; }

cd "$here"
RUSTUP_TOOLCHAIN=${RUSTUP_TOOLCHAIN:-stable} cargo zigbuild --offline --release --target "$target"
built=$here/target/$target/release
version=$(sed -n 's/^version = "\(.*\)"$/\1/p' Cargo.toml | head -1)

# WebView2Loader.dll is what webview2-com-sys's build left for this processor; the newest, where builds left several.
loader=$(ls -t "$built"/build/webview2-com-sys-*/out/x64/WebView2Loader.dll 2>/dev/null | head -1)
[ -n "$loader" ] || { echo "build-windows: the build left no WebView2Loader.dll under $built/build: build again." >&2; exit 1; }

out=$here/target/windows
folder=$out/moonglass-window
rm -rf "$folder"
mkdir -p "$folder"
cp "$built/moonglass-window.exe" "$loader" "$folder/"
cat > "$folder/README.txt" <<EOF
moonglass-window $version: a native window for a moon glass app.

  moonglass-window.exe --url http://127.0.0.1:7794 --title ArgoFab
  moonglass-window.exe --dist C:\\path\\to\\dist --title "My editor"

WebView2Loader.dll stays beside the program: it is how the program finds Microsoft's WebView2 runtime, which
comes with Windows 11 (on Windows 10, Microsoft's Evergreen installer puts it there). --help says the rest.
The window keeps each app's place and storage under %LOCALAPPDATA%\\moonglass-window.
EOF
zip=$out/moonglass-window-$version-windows-x64.zip
rm -f "$zip"
python3 - "$folder" "$zip" <<'EOF'
import os, sys, zipfile
folder, zipped = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(zipped, "w", zipfile.ZIP_DEFLATED) as archive:
    for name in sorted(os.listdir(folder)):
        # Nobody's in particular and of no day: the same bytes whoever makes it.
        info = zipfile.ZipInfo(f"moonglass-window/{name}", date_time=(1980, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        with open(os.path.join(folder, name), "rb") as one:
            archive.writestr(info, one.read())
EOF
echo "built $folder"
echo "zipped $zip"
if [ -n "$copy" ]; then
  mkdir -p "$copy"
  cp "$folder"/* "$copy/"
  echo "copied to $copy"
fi
