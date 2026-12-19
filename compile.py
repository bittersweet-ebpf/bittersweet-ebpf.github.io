#!/usr/bin/env python3
"""Build website/data/benchmarks.json from per-project config.yaml and results."""
from __future__ import print_function

import json
import os
import sys

try:
    import yaml
except ImportError:
    yaml = None

WEBSITE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(WEBSITE_DIR, ".."))
CONFIG_PATH = os.path.join(WEBSITE_DIR, "config.yaml")
OUT_PATH = os.path.join(WEBSITE_DIR, "data", "benchmarks.json")

SYS_MAP = {
    "vanilla": "vanilla",
    "bmc": "ebpf",
    "ebpf": "ebpf",
    "kfunc": "kfunc",
    "aegean": "aegean",
    "aegean-tcp": "aegean",
}


def load_yaml(path):
    if yaml is None:
        raise SystemExit("PyYAML is required to compile website data")
    with open(path) as f:
        return yaml.safe_load(f) or {}


def paper_system(paper):
    paper = (paper or "ebpf").strip().lower()
    if paper in ("ebpf", "bmc"):
        return "ebpf"
    if paper == "kfunc":
        return "kfunc"
    raise SystemExit("unknown paper method '%s' (expected ebpf or kfunc)" % paper)


def mops(rec):
    if not rec:
        return None
    if rec.get("rps") is None:
        return None
    return float(rec["rps"]) / 1e6


def point_label(exp, set_ratio):
    if exp == "rw":
        get_pct = int(round((1.0 - float(set_ratio)) * 100))
        set_pct = int(round(float(set_ratio) * 100))
        return "rw %d:%d" % (get_pct, set_pct)
    if exp == "tcp":
        return "tcp"
    return "scale"


def collect_points(results):
    points = []
    runs = results.get("runs") or {}
    for exp, run in runs.items():
        grouped = {}
        for rec in run.get("records") or []:
            key = (exp, round(float(rec.get("set_ratio") or 0.0), 4))
            grouped.setdefault(key, {})
            mapped = SYS_MAP.get(rec.get("system"))
            if mapped:
                grouped[key][mapped] = rec
        for (exp_name, set_ratio), systems in grouped.items():
            points.append({
                "exp": exp_name,
                "set_ratio": set_ratio,
                "label": point_label(exp_name, set_ratio),
                "systems": systems,
            })
    return points


def pick_best_point(points, paper):
    best = None
    best_speedup = None
    for point in points:
        paper_rec = point["systems"].get(paper)
        aegean_rec = point["systems"].get("aegean")
        paper_mops = mops(paper_rec)
        aegean_mops = mops(aegean_rec)
        if paper_mops in (None, 0) or aegean_mops is None:
            continue
        speedup = aegean_mops / paper_mops
        if best is None or speedup > best_speedup:
            best = point
            best_speedup = speedup
    return best, best_speedup


def compile_project(rel_path):
    proj_dir = os.path.join(ROOT_DIR, rel_path)
    cfg_path = os.path.join(proj_dir, "config.yaml")
    results_path = os.path.join(proj_dir, "results", "results.json")
    if not os.path.isfile(cfg_path):
        raise SystemExit("missing %s" % cfg_path)
    if not os.path.isfile(results_path):
        raise SystemExit("missing %s" % results_path)

    cfg = load_yaml(cfg_path)
    with open(results_path) as f:
        results = json.load(f)

    paper = paper_system(cfg.get("paper"))
    point, speedup = pick_best_point(collect_points(results), paper)
    values = {"vanilla": None, "ebpf": None, "kfunc": None, "aegean": None}
    metric = cfg.get("metric") or "Throughput"
    if point:
        for name in values:
            values[name] = mops(point["systems"].get(name))
        metric = "%s · %s" % (metric, point["label"])

    venue = str(cfg.get("venue") or "")
    return {
        "id": os.path.basename(rel_path.rstrip("/")),
        "project": cfg.get("project") or os.path.basename(rel_path.rstrip("/")),
        "venue": venue,
        "venueUrl": cfg.get("venue_url") or "",
        "repoUrl": cfg.get("repo_url") or "",
        "metric": metric,
        "direction": cfg.get("direction") or "higher",
        "paperMethod": paper,
        "paperSpeedup": speedup,
        "values": values,
    }


def main():
    cfg = load_yaml(CONFIG_PATH)
    projects = []
    for rel_path in cfg.get("projects") or []:
        projects.append(compile_project(rel_path))

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w") as f:
        json.dump({"projects": projects}, f, indent=2)
        f.write("\n")
    print("[website] wrote %s (%d projects)" % (OUT_PATH, len(projects)))
    for p in projects:
        sp = p.get("paperSpeedup")
        print("  %s  paper=%s  aegean/paper=%s  metric=%s" % (
            p["project"], p["paperMethod"],
            ("%.2fx" % sp) if sp is not None else "n/a",
            p["metric"]))


if __name__ == "__main__":
    sys.exit(main())
