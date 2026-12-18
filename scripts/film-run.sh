#!/usr/bin/env bash
# Run bounded, disjoint workers. Existing JPEGs are checked and reused.
set -euo pipefail
workers="${WORKERS:-1}"
output="${1:-out/film-720p}"
width="${WIDTH:-1280}"
fps="${FPS:-24}"
backend="${BACKEND:-swiftshader}"
html="${HTML:-artifacts/夜鹭-合场动作审查.html}"
if [ "$#" -gt 0 ]; then shift; fi
mkdir -p "$output"
n=$((59*fps))
pids=()
trap 'kill "${pids[@]}" 2>/dev/null || true' INT TERM
for ((w=0;w<workers;w++)); do
  a=$((w*n/workers))
  b=$(((w+1)*n/workers))
  python3 scripts/film-frames.py --output "$output" --html "$html" --width "$width" --fps "$fps" --backend "$backend" --range "$a" "$b" "$@" >"$output/worker-$w.log" 2>&1 &
  pids+=("$!")
done
status=0
for pid in "${pids[@]}"; do wait "$pid" || status=1; done
exit "$status"
