#!/usr/bin/env python3
"""The engines experiment (docs/engines.md): moon glass's pages opened in each web engine a desktop window might use,
each a fresh process with a fresh profile, measured from the outside (start, memory) and from inside the page
(probe.ts: paints, frames, the graphics rung, what works).

  python3 experiments/engines/run.py [--engines a,b] [--scenarios a,b] [--reps N] [--port P]

Engines (each opens a window for a few seconds and is closed by its process id when measured):
  webview2       moonglass-window.exe on the Windows host (WebView2), through WSL's interop
  chromium-win   the Chromium Playwright keeps on the Windows host, as an app window: what a bundled build ships
  edge-win       Edge on the Windows host as an app window, with a profile of its own
  chromium-win-headless, edge-win-headless   the same two headless: nothing shown on the Windows desktop
  webkitgtk      the Linux moonglass-window (WebKitGTK) under WSLg
  webkitgtk-unseen  the same with --probe: opened unseen, so only what needs no frame (scenario `features`)
  chromium-wslg  the Chromium Playwright keeps here, headed under WSLg
  headless       the headless Chromium the browser checks use; headless-webgpu with their WebGPU flags

The pages are a copy of dist/ taken as the run begins (snapshot/), served on 127.0.0.1 by this script with the probe put
into each page; Windows reaches it through WSL's forwarding of localhost. Every report is kept in out/reports.jsonl
and each run's row in out/results.jsonl; summarise.py makes the tables.
"""
import argparse
import json
import mimetypes
import os
import shutil
import signal
import subprocess
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = HERE / "out"
SNAPSHOT = HERE / "snapshot"
MODULES = Path(os.environ.get("MOONGLASS_NODE_MODULES", ROOT.parent / "mythwright-app/ui/node_modules"))
LIBS = ROOT.parent / "mythwright-app/target/tools/browser-libs/extracted/usr/lib/x86_64-linux-gnu"
PLAYWRIGHT = Path.home() / ".cache/ms-playwright"


def windows_local() -> tuple[Path, str]:
    """The Windows host's %LOCALAPPDATA%, as WSL reaches it and as Windows names it (WIN_LOCAL names another)."""
    said = os.environ.get("WIN_LOCAL") or subprocess.run(["cmd.exe", "/c", "echo %LOCALAPPDATA%"], capture_output=True, text=True,
                                                        cwd="/mnt/c").stdout.strip()
    return Path(subprocess.run(["wslpath", "-u", said], capture_output=True, text=True).stdout.strip()), said


WIN_LOCAL_WSL, WIN_LOCAL = windows_local() if Path("/mnt/c").is_dir() else (Path("/nonexistent"), "")
# The window built for Windows (desktop/build-windows.sh), copied where Windows runs it from; WIN_WINDOW names another.
WIN_WINDOW = Path(os.environ.get("WIN_WINDOW", WIN_LOCAL_WSL / "mw-scratch/moonglass-window/moonglass-window.exe"))
WIN_CHROMIUM = WIN_LOCAL_WSL / "ms-playwright/chromium-1228/chrome-win64/chrome.exe"
WIN_EDGE = Path("/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe")
WIN_SCRATCH_WSL = WIN_LOCAL_WSL / "mw-scratch/engines"
WIN_SCRATCH = WIN_LOCAL + "\\mw-scratch\\engines"
LINUX_WINDOW = HERE / "target/release/moonglass-window"
WEBGPU_FLAGS = ["--enable-unsafe-webgpu", "--use-angle=swiftshader", "--enable-features=Vulkan", "--use-vulkan=swiftshader",
                "--use-webgpu-adapter=swiftshader"]
# A bundled Chromium is shipped with its calls home turned off; these keep the baselines off the network too.
QUIET = ["--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--disable-component-update",
         "--disable-sync", "--no-pings", "--disable-domain-reliability", "--disable-features=Translate,OptimizationHints,MediaRouter",
         "--window-size=1360,860"]

SCENARIOS = {
    "demo": "/?",
    "features": "/?",
    "demo-webgl2": "/?gpu=webgl2&",
    "demo-canvas2d": "/?gpu=canvas2d&",
    "bubbles": "/bubbles/?restafter=600000&",
    "flowers": "/flowers/?restafter=600000&",
    "video": "/templates/?t=video-editor&keep=0&",
    "image": "/templates/?t=image-editor&keep=0&",
}
WINDOWS = {"webview2", "chromium-win", "edge-win", "chromium-win-headless", "edge-win-headless"}

reports: dict[str, list[dict]] = {}
released: set[tuple[str, str]] = set()
lock = threading.Condition()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, code: int, body: bytes, kind: str = "text/plain"):
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_POST(self):
        if not self.path.startswith("/__engines/report"):
            return self.send(404, b"")
        said = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        said["received"] = time.time() * 1000
        with lock:
            reports.setdefault(said.get("run") or "", []).append(said)
            with open(OUT / "reports.jsonl", "a") as kept:
                kept.write(json.dumps(said) + "\n")
            lock.notify_all()
        self.send(204, b"")

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/__engines/probe.js":
            return self.send(200, (OUT / "probe.js").read_bytes(), "text/javascript")
        if url.path == "/__engines/late":
            time.sleep(min(120, int(parse_qs(url.query).get("ms", ["0"])[0]) / 1000))
            return self.send(200, b"<!doctype html><title>held</title>", "text/html")
        if url.path == "/__engines/go":
            asked = parse_qs(url.query)
            ok = (asked.get("run", [""])[0], asked.get("step", [""])[0]) in released
            return self.send(200, b"go" if ok else b"wait")
        path = (SNAPSHOT / unquote(url.path).lstrip("/")).resolve()
        if SNAPSHOT not in path.parents and path != SNAPSHOT:
            return self.send(404, b"")
        if path.is_dir():
            path = path / "index.html"
        if not path.is_file():
            return self.send(404, b"")
        body = path.read_bytes()
        kind = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        if path.suffix in (".js", ".mjs"):
            kind = "text/javascript"
        if path.suffix == ".html":
            body = body.replace(b"<head>", b'<head><script src="/__engines/probe.js"></script>', 1)
            kind = "text/html; charset=utf-8"
        self.send(200, body, kind)

    do_HEAD = do_GET


def wait_for(run: str, phase: str, seconds: float) -> dict | None:
    end = time.time() + seconds
    with lock:
        while time.time() < end:
            for one in reports.get(run, []):
                if one.get("phase") == phase:
                    return one
                if one.get("phase") == "failed":
                    return None
            lock.wait(0.2)
    return None


def release(run: str, step: str):
    with lock:
        released.add((run, step))


# --- Windows: processes read and ended through PowerShell and taskkill, by id ---------------------------------------

PS_TREE = r"""
$all = Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine,WorkingSetSize,PrivatePageCount,
  @{n='Start';e={([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds()}}
$all | ConvertTo-Json -Compress -Depth 2
"""


def powershell(script: str) -> str:
    return subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script], capture_output=True,
                          text=True, timeout=60, cwd=WIN_LOCAL_WSL).stdout


def win_processes() -> list[dict]:
    said = powershell(PS_TREE).strip()
    return json.loads(said) if said else []


def tree_of(processes: list[dict], root: int, parent="ParentProcessId", pid="ProcessId") -> list[dict]:
    children: dict[int, list[dict]] = {}
    for one in processes:
        children.setdefault(one[parent], []).append(one)
    out, todo = [], [p for p in processes if p[pid] == root]
    while todo:
        one = todo.pop()
        out.append(one)
        todo.extend(c for c in children.get(one[pid], []) if c[pid] != one[pid])
    return out


def win_root(processes: list[dict], name: str, mark: str) -> dict | None:
    found = [p for p in processes if (p.get("Name") or "").lower() == name and mark in (p.get("CommandLine") or "")
             and "--type=" not in (p.get("CommandLine") or "")]
    return min(found, key=lambda p: p["Start"]) if found else None


def win_memory(processes: list[dict], root: int) -> dict:
    tree = tree_of(processes, root)
    return {"processes": len(tree), "names": sorted({p["Name"] for p in tree}),
            "workingSetMB": round(sum(p["WorkingSetSize"] or 0 for p in tree) / 2**20, 1),
            "privateMB": round(sum(p["PrivatePageCount"] or 0 for p in tree) / 2**20, 1),
            "pids": [p["ProcessId"] for p in tree]}


# --- Linux: /proc ------------------------------------------------------------------------------------------------------

def linux_processes() -> list[dict]:
    out = []
    for entry in Path("/proc").iterdir():
        if not entry.name.isdigit():
            continue
        try:
            stat = (entry / "stat").read_text()
            ppid = int(stat.rsplit(")", 1)[1].split()[1])
            name = stat.split("(", 1)[1].rsplit(")", 1)[0]
            rss = pss = 0
            for line in (entry / "status").read_text().splitlines():
                if line.startswith("VmRSS:"):
                    rss = int(line.split()[1])
            try:
                for line in (entry / "smaps_rollup").read_text().splitlines():
                    if line.startswith("Pss:"):
                        pss = int(line.split()[1])
            except OSError:
                pass
            out.append({"pid": int(entry.name), "ppid": ppid, "name": name, "rssKB": rss, "pssKB": pss})
        except (OSError, IndexError, ValueError):
            continue
    return out


def linux_memory(root: int) -> dict:
    tree = tree_of(linux_processes(), root, parent="ppid", pid="pid")
    return {"processes": len(tree), "names": sorted({p["name"] for p in tree}),
            "rssMB": round(sum(p["rssKB"] for p in tree) / 1024, 1), "pssMB": round(sum(p["pssKB"] for p in tree) / 1024, 1),
            "pids": [p["pid"] for p in tree]}


# --- One run -----------------------------------------------------------------------------------------------------------

class Launched:
    def __init__(self, engine: str, run: str, url: str):
        self.engine, self.run, self.url = engine, run, url
        self.root: int | None = None
        self.spawn: float | None = None
        env = dict(os.environ)
        if engine == "webview2":
            env["MOONGLASS_WINDOW_HOME"] = f"{WIN_SCRATCH}\\home-{run}"
            env["WSLENV"] = "MOONGLASS_WINDOW_HOME"
            argv = [str(WIN_WINDOW), "--url", url, "--id", f"eng-{run}", "--frame", "system"]
            self.mark, self.name = f"eng-{run}", "moonglass-window.exe"
        elif engine in ("chromium-win", "edge-win"):
            exe = WIN_CHROMIUM if engine == "chromium-win" else WIN_EDGE
            argv = [str(exe), f"--app={url}", f"--user-data-dir={WIN_SCRATCH}\\profile-{run}", *QUIET]
        elif engine in ("chromium-win-headless", "edge-win-headless"):
            # Headless shows nothing on the desktop: what could be measured while the owner's screen was not to be used.
            exe = WIN_CHROMIUM if engine.startswith("chromium") else WIN_EDGE
            argv = [str(exe), "--headless", f"--user-data-dir={WIN_SCRATCH}\\profile-{run}", *QUIET, url]
            self.mark, self.name = f"profile-{run}", exe.name.lower()
        elif engine == "webkitgtk":
            env["MOONGLASS_WINDOW_HOME"] = str(OUT / f"home-{run}")
            argv = [str(LINUX_WINDOW), "--url", url, "--id", f"eng-{run}", "--frame", "system"]
        elif engine == "webkitgtk-unseen":
            # The window's own --probe: opened unseen, so nothing shows on a desktop; the page holds its load (eng_hold).
            env["MOONGLASS_WINDOW_HOME"] = str(OUT / f"home-{run}")
            argv = [str(LINUX_WINDOW), "--url", url + "&eng_hold=28000", "--id", f"eng-{run}", "--probe"]
        elif engine == "chromium-wslg":
            env["LD_LIBRARY_PATH"] = f"{LIBS}:{LIBS}/nss"
            argv = [str(PLAYWRIGHT / "chromium-1228/chrome-linux64/chrome"), f"--app={url}",
                    f"--user-data-dir={OUT}/profile-{run}", "--password-store=basic", *QUIET]
        elif engine in ("headless", "headless-webgpu"):
            env["LD_LIBRARY_PATH"] = f"{LIBS}:{LIBS}/nss"
            flags = WEBGPU_FLAGS if engine == "headless-webgpu" else []
            argv = [str(PLAYWRIGHT / "chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell"),
                    f"--user-data-dir={OUT}/profile-{run}", *QUIET, *flags, url]
        else:
            raise SystemExit(f"No engine called {engine}.")
        self.spawn = time.time() * 1000
        self.proc = subprocess.Popen(argv, env=env, cwd=WIN_LOCAL_WSL if engine in WINDOWS else HERE,
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        if engine not in WINDOWS:
            self.root = self.proc.pid

    def find(self) -> None:
        """The Windows process's id and start, by its unique argument; its start replaces the interop's."""
        if self.engine not in WINDOWS or self.root:
            return
        for _ in range(20):
            got = win_root(win_processes(), self.name, self.mark)
            if got:
                self.root, self.spawn = got["ProcessId"], got["Start"]
                return
            time.sleep(0.5)

    def memory(self) -> dict | None:
        if not self.root:
            return None
        return win_memory(win_processes(), self.root) if self.engine in WINDOWS else linux_memory(self.root)

    def end(self) -> bool:
        """Ends the process tree by id, and says whether anything of it is left."""
        if self.engine in WINDOWS:
            if self.root:
                subprocess.run(["taskkill.exe", "/PID", str(self.root), "/T", "/F"], capture_output=True, timeout=60,
                               cwd=WIN_LOCAL_WSL)
            try:
                self.proc.wait(10)
            except subprocess.TimeoutExpired:
                self.proc.kill()
            left = [p for p in win_processes() if self.mark in (p.get("CommandLine") or "")] if self.root else []
            return not left
        pids = linux_memory(self.root)["pids"] if self.root else []
        try:
            os.kill(self.root, signal.SIGTERM)
            self.proc.wait(5)
        except (subprocess.TimeoutExpired, ProcessLookupError):
            pass
        for pid in pids:
            try:
                os.kill(pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
        try:
            self.proc.wait(5)
        except subprocess.TimeoutExpired:
            pass
        alive = {p["pid"] for p in linux_processes()}
        return not (set(pids) & alive)


def one(engine: str, scenario: str, rep: int, port: int) -> dict:
    run = f"{engine}-{scenario}-{rep}-{uuid.uuid4().hex[:6]}"
    url = f"http://127.0.0.1:{port}{SCENARIOS[scenario]}eng_run={run}&eng_scn={scenario.split('-')[0]}"
    row: dict = {"run": run, "engine": engine, "scenario": scenario, "rep": rep, "began": time.strftime("%Y-%m-%dT%H:%M:%S")}
    launched = Launched(engine, run, url)
    try:
        launched.find()
        ready = wait_for(run, "ready", 60)
        row["ready"] = bool(ready)
        if ready:
            kind = scenario.split("-")[0]
            if kind == "demo":
                if wait_for(run, "rest", 30):
                    row["memoryAtRest"] = launched.memory()
                release(run, "rest")
            elif kind in ("bubbles", "flowers"):
                if wait_for(run, "hold", 30):
                    row["memoryRunning"] = launched.memory()
                release(run, "mem")
            done = wait_for(run, "done", 120)
            row["done"] = bool(done)
            if kind in ("video", "image"):
                row["memoryRunning"] = launched.memory()
    finally:
        row["spawn"] = launched.spawn
        row["windowsPid"] = launched.root if engine in WINDOWS else None
        row["closed"] = launched.end()
    row["reports"] = reports.get(run, [])
    return row


def prepare(port: int, keep: bool):
    OUT.mkdir(exist_ok=True)
    if not (keep and SNAPSHOT.exists()):
        shutil.rmtree(SNAPSHOT, ignore_errors=True)
        shutil.copytree(ROOT / "dist", SNAPSHOT, ignore=shutil.ignore_patterns("*.map"))
    subprocess.run([str(MODULES / ".bin/esbuild"), str(HERE / "probe.ts"), "--bundle", "--format=iife", "--target=es2022",
                    f"--outfile={OUT / 'probe.js'}", "--log-level=warning", "--minify"], check=True)
    if any(e in WINDOWS for e in ENGINES):
        WIN_SCRATCH_WSL.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


if __name__ == "__main__":
    asked = argparse.ArgumentParser()
    asked.add_argument("--engines", default="webview2,chromium-win,edge-win")
    asked.add_argument("--scenarios", default=",".join(SCENARIOS))
    asked.add_argument("--reps", type=int, default=3)
    asked.add_argument("--forced-reps", type=int, default=1, help="repetitions of the demo with a rung forced")
    asked.add_argument("--port", type=int, default=7811)
    asked.add_argument("--keep-snapshot", action="store_true")
    said = asked.parse_args()
    ENGINES = said.engines.split(",")
    server = prepare(said.port, said.keep_snapshot)
    for rep in range(1, said.reps + 1):
        for scenario in said.scenarios.split(","):
            if scenario.startswith("demo-") and rep > said.forced_reps:
                continue
            for engine in ENGINES:
                row = one(engine, scenario, rep, said.port)
                with open(OUT / "results.jsonl", "a") as kept:
                    kept.write(json.dumps(row) + "\n")
                phases = [r["phase"] for r in row["reports"]]
                print(f"{row['run']}: ready={row.get('ready')} done={row.get('done')} closed={row['closed']} {phases}", flush=True)
                time.sleep(1)
    server.shutdown()
