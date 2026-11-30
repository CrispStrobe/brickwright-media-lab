#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 2 || $# -gt 3 || ( ${3:-360} != 360 && ${3:-360} != 1440 ) ]]; then
    echo "Usage: DOSBOX_X=/path/to/dosbox-x BW_BOARD_DIR=/path/to/bw-board $0 /path/to/microsoft.tar.gz output.img [360|1440]" >&2
    exit 2
fi
project="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
python3 "$project/stage-source.py" "$1" "$work/dos"
cat > "$work/build.conf" <<CONF
[sdl]
output=surface
[dosbox]
machine=svga_s3
memsize=16
[cpu]
core=dynamic
cycles=max
[mixer]
nosound=true
[autoexec]
mount c "$work/dos"
c:
call build
exit
CONF
SDL_VIDEODRIVER=dummy SDL_AUDIODRIVER=dummy "${DOSBOX_X:-dosbox-x}" \
    -conf "$work/build.conf" -fastlaunch -silent > "$work/host.log" 2>&1 || {
    tail -60 "$work/host.log" >&2
    exit 1
}
if ! [[ -f "$work/dos/STATUS.TXT" ]] || ! grep -q '^complete' "$work/dos/STATUS.TXT"; then
    tail -60 "$work/dos/BUILD.LOG" >&2
    exit 1
fi
node "$project/make-image.mjs" "$work/dos/SRC" "$2" "${3:-360}"
