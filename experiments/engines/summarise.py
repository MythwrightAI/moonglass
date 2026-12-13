#!/usr/bin/env python3
"""The engines experiment's tables: out/results.jsonl (run.py) read into the medians docs/engines.md shows.

  python3 experiments/engines/summarise.py [results.jsonl ...] [--json summary.json]

Each figure is the median over the runs of an engine and a scenario, with the runs counted. Times are from the
engine's process starting (on Windows, the process's own start as the system says it; on Linux, when it was spawned)
to the moment the page says, read on the one clock of the machine the engine runs on.
"""
import json
import statistics
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def median(values):
    values = [v for v in values if isinstance(v, (int, float))]
    return round(statistics.median(values), 1) if values else None


def phase(row, name):
    return next((r for r in row["reports"] if r.get("phase") == name), None)


def startup(row):
    ready = phase(row, "ready")
    if not ready or not row.get("spawn"):
        return None
    paint = next((ready.get(k) for k in ("firstContentfulPaint", "firstPaint", "firstFrame") if ready.get(k) is not None), None)
    return {
        "toNavigation": ready["origin"] - row["spawn"],
        "toFirstPaint": None if paint is None else ready["origin"] + paint - row["spawn"],
        "toInteractive": ready["epoch"] - row["spawn"],
        "navToPaint": paint,
        "navToInteractive": ready["now"],
        "responseEnd": ready.get("responseEnd"),
        "lastResourceEnd": ready.get("lastResourceEnd"),
    }


def table(head, rows):
    out = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    out += ["| " + " | ".join("–" if c is None else str(c) for c in row) + " |" for row in rows]
    return "\n".join(out)


def main(paths, summary_path):
    rows = [json.loads(line) for p in paths for line in Path(p).read_text().splitlines() if line.strip()]
    engines = list(dict.fromkeys(r["engine"] for r in rows))
    by = lambda engine, scenario: [r for r in rows if r["engine"] == engine and r["scenario"] == scenario]
    summary = {}
    print("## Start (ms from the process starting; median of runs)\n")
    lines = []
    for engine in engines:
        for scenario in ("demo", "bubbles", "video", "image"):
            got = [s for s in (startup(r) for r in by(engine, scenario)) if s]
            if not got:
                continue
            m = {k: median([g[k] for g in got]) for k in got[0]}
            summary.setdefault(engine, {}).setdefault(scenario, {})["start"] = m | {"runs": len(got)}
            lines.append([engine, scenario, len(got), m["toNavigation"], m["toFirstPaint"], m["toInteractive"], m["responseEnd"], m["lastResourceEnd"]])
    print(table(["engine", "page", "runs", "to navigation", "to first paint", "to interactive", "document fetched (nav ms)", "last file fetched (nav ms)"], lines))

    print("\n## Memory (MB, the process tree; median of runs)\n")
    lines = []
    for engine in engines:
        for scenario, key in (("demo", "memoryAtRest"), ("bubbles", "memoryRunning"), ("flowers", "memoryRunning"), ("video", "memoryRunning"), ("image", "memoryRunning")):
            got = [r[key] for r in by(engine, scenario) if r.get(key)]
            if not got:
                continue
            m = {k: median([g.get(k) for g in got]) for k in ("workingSetMB", "privateMB", "rssMB", "pssMB", "processes")}
            summary.setdefault(engine, {}).setdefault(scenario, {})["memory"] = m | {"runs": len(got), "names": got[0]["names"]}
            lines.append([engine, scenario + (" (at rest)" if key == "memoryAtRest" else " (running)"), len(got), m["processes"], m["workingSetMB"], m["privateMB"], m["rssMB"], m["pssMB"]])
    print(table(["engine", "page", "runs", "processes", "working set", "private", "RSS", "PSS"], lines))

    print("\n## Frames (gaps between frames in ms; median of runs)\n")
    lines = []
    for engine in engines:
        for scenario in ("bubbles", "flowers", "video", "image"):
            got = [phase(r, "frames") for r in by(engine, scenario)]
            got = [g for g in got if g]
            if not got:
                continue
            gaps = [g["gaps"] for g in got]
            m = {k: median([g.get(k) for g in gaps]) for k in ("fps", "median", "p95", "p99", "worst", "over33", "hiddenFrames")}
            extra = {}
            if got[0].get("layer"):
                layer = [g["layer"] for g in got]
                extra = {"rung": layer[0]["rung"], "tier": layer[0]["tier"], "drawnPerSecond": median([l["rate"] for l in layer]), "cpuMs": median([l["cpuMs"] for l in layer]), "waited": median([l["waited"] for l in layer])}
            if "appFrameMs" in got[0]:
                extra["appFrameMs"] = median([g.get("appFrameMs") for g in got])
            if "spacePlays" in got[0]:
                extra["spacePlays"] = all(g["spacePlays"] for g in got)
            if "zoomsSeen" in got[0]:
                extra["zoomsSeen"] = median([g["zoomsSeen"] for g in got])
            summary.setdefault(engine, {}).setdefault(scenario, {})["frames"] = m | extra | {"runs": len(got)}
            said = ", ".join(f"{k} {v}" for k, v in extra.items())
            lines.append([engine, scenario, len(got), m["fps"], m["median"], m["p95"], m["p99"], m["worst"], m["over33"], said])
    print(table(["engine", "page", "runs", "fps", "median", "p95", "p99", "worst", "gaps > 33 ms", "the page's own"], lines))

    print("\n## Graphics and the effects' pixel table\n")
    lines = []
    for engine in engines:
        offered = next((phase(r, "offered") for r in rows if r["engine"] == engine and phase(r, "offered")), None)
        g = (offered or {}).get("graphics", {})
        adapter = g.get("adapter")
        adapter = f"{adapter.get('vendor')} {adapter.get('architecture')}{' (fallback)' if adapter.get('fallback') else ''}" if isinstance(adapter, dict) else adapter
        webgl = g.get("webgl2", {}).get("renderer") if isinstance(g.get("webgl2"), dict) else g.get("webgl2")
        tables = []
        for scenario in ("demo", "demo-webgl2", "demo-canvas2d"):
            effects = [phase(r, "effects") for r in by(engine, scenario)]
            effects = [e for e in effects if e]
            if effects:
                e = effects[0]
                passed = sum(t["ok"] for t in e["table"])
                tables.append(f"{(e.get('info') or {}).get('rung')}: {passed}/{len(e['table'])}")
        line = next((phase(r, "ready").get("line") for r in by(engine, "demo") if phase(r, "ready")), None)
        summary.setdefault(engine, {})["graphics"] = {"webgpu": g.get("navigatorGpu"), "adapter": adapter, "webgl2": webgl, "line": line, "tables": tables}
        lines.append([engine, g.get("navigatorGpu"), adapter, webgl, line, "; ".join(tables)])
    print(table(["engine", "navigator.gpu", "WebGPU adapter", "WebGL2 renderer", "the demo's line took", "pixel table by rung"], lines))

    print("\n## What the engine offers\n")
    offered = {e: next((phase(r, "offered")["offered"] for r in rows if r["engine"] == e and phase(r, "offered")), None) for e in engines}
    keys = list(dict.fromkeys(k for o in offered.values() if o for k in o))
    print(table(["feature", *engines], [[k, *[("yes" if o.get(k) is True else "no" if o.get(k) is False else o.get(k)) if o else None for o in offered.values()]] for k in keys]))
    for e, o in offered.items():
        summary.setdefault(e, {})["offered"] = o

    print("\n## Smoke and errors\n")
    for engine in engines:
        smoke = next((phase(r, "effects").get("smoke") for r in by(engine, "demo") if phase(r, "effects")), None)
        errors = sorted({e for r in rows if r["engine"] == engine for rep in r["reports"] for e in rep.get("errors", [])})
        unclosed = [r["run"] for r in rows if r["engine"] == engine and not r.get("closed")]
        unready = [r["run"] for r in rows if r["engine"] == engine and not r.get("ready") and r["scenario"] != "features"]
        summary.setdefault(engine, {})["smoke"] = {"smoke": smoke, "errors": errors, "notClosed": unclosed, "notReady": unready}
        print(f"- **{engine}**: smoke {smoke}; errors {errors[:6] or 'none'}; not ready {unready or 'none'}; left open {unclosed or 'none'}")
    if summary_path:
        Path(summary_path).write_text(json.dumps(summary, indent=1) + "\n")


if __name__ == "__main__":
    args = sys.argv[1:]
    out = None
    if "--json" in args:
        at = args.index("--json")
        out = args[at + 1]
        del args[at:at + 2]
    main(args or [HERE / "out/results.jsonl"], out)
