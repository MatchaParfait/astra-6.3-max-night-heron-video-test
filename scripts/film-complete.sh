#!/usr/bin/env bash
# A resumable local rendering job; no network access or credentials.
set -euo pipefail
out="${1:-out/final-720}"
audio="${2:?Supply the previously verified 59-second WAV.}"
width="${WIDTH:-1280}"
fps="${FPS:-24}"
name="夜鹭-水边有五团东西"
if [ "$width" -eq 2560 ] && [ "$fps" -eq 60 ]; then name="$name-2K60"; fi
if [ "$#" -ge 2 ]; then shift 2; fi
mkdir -p "$out" artifacts
[ -s "$audio" ] || { echo "Missing audio $audio" >&2; exit 2; }
exec 9>"$out/run.lock"
if ! flock -n 9; then echo 'This render directory already has a supervisor.' >&2; exit 3; fi
echo "$$" >"$out/supervisor.pid"
echo "started $(date -Is) rev=$(git rev-parse HEAD)" >"$out/JOB"
trap 'code=$?; if [ "$code" -ne 0 ]; then printf "failed %s code=%d\n" "$(date -Is)" "$code" >>"$out/JOB"; fi' EXIT
if [ ! -s "artifacts/$name-母版.mp4" ]; then
  bash scripts/film-run.sh "$out" "$@"
  printf 'master encode %s\n' "$(date -Is)" >>"$out/JOB"
  python3 scripts/film-finish.py "$out" --audio "$audio" --out "artifacts/$name-母版.mp4" >"$out/master.json" 2>"$out/master.log"
fi
if [ "$width" -le 1280 ] && [ "$fps" -le 30 ] && [ ! -s "artifacts/$name.mp4" ]; then
  printf 'compact encode %s\n' "$(date -Is)" >>"$out/JOB"
  python3 scripts/film-finish.py "$out" --audio "$audio" --compact --out "artifacts/$name.mp4" >"$out/compact.json" 2>"$out/compact.log"
fi
printf 'complete %s\n' "$(date -Is)" >>"$out/JOB"
