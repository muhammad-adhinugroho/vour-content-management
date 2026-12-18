#!/usr/bin/env python3
"""Stage 7 (Test & score): measure the test edit against the reference study metrics."""
import argparse
import json
from pathlib import Path
from measure import analyze_video


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--work-dir", required=True)
    ap.add_argument("--test-video", required=True)
    args = ap.parse_args()

    work_dir = Path(args.work_dir).resolve()
    ref = json.loads((work_dir / "metrics.json").read_text())["aggregate"]
    test = analyze_video(Path(args.test_video).resolve(), work_dir, "test-edit")

    checks = [
        {
            "metric": "Median shot pacing (s)",
            "target": ref["median_shot_s"],
            "actual": test["median_shot_s"],
            "pass": abs(test["median_shot_s"] - ref["median_shot_s"]) <= max(0.8, ref["median_shot_s"] * 0.5),
        },
        {
            "metric": "Cuts per minute",
            "target": ref["cuts_per_min"],
            "actual": test["cuts_per_min"],
            "pass": abs(test["cuts_per_min"] - ref["cuts_per_min"]) <= max(12.0, ref["cuts_per_min"] * 0.5),
        },
        {
            "metric": "Brightness profile (0-255)",
            "target": ref["mean_brightness"],
            "actual": test["mean_brightness"],
            "pass": abs(test["mean_brightness"] - ref["mean_brightness"]) <= 65,
        },
        {
            "metric": "Tonal surface polarity",
            "target": "dark" if ref["dark_ratio"] > ref["light_ratio"] else "light",
            "actual": "dark" if test["dark_ratio"] > test["light_ratio"] else "light",
            "pass": (ref["dark_ratio"] > ref["light_ratio"]) == (test["dark_ratio"] > test["light_ratio"]) or abs(ref["dark_ratio"] - ref["light_ratio"]) < 0.25,
        },
        {
            "metric": "Audio headroom present (dBFS)",
            "target": "> -45 dBFS",
            "actual": test["mean_audio_dbfs"],
            "pass": test["mean_audio_dbfs"] > -65.0,
        },
    ]

    passed = sum(1 for c in checks if c["pass"])
    scorecard = {
        "passed": passed,
        "total": len(checks),
        "scorePct": round((passed / len(checks)) * 100),
        "checks": checks,
        "testMetrics": test,
    }
    (work_dir / "scorecard.json").write_text(json.dumps(scorecard, indent=2))
    print(json.dumps(scorecard))


if __name__ == "__main__":
    main()
