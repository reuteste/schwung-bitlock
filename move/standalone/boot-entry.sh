#!/bin/sh
# Started by Schwung's boot selector (docs/BOOT_TARGETS.md). Every way out ends in something that runs.
DIR="$(cd "$(dirname "$0")" && pwd)"; RETURN="${BITLOCK_SHM:-/dev/shm}/.bitlock-return"
SCHWUNG_ENTRY="${SCHWUNG_ENTRY:-/data/UserData/schwung/schwung-entry.sh}"; ORIGINAL="${MOVE_ORIGINAL:-/opt/move/MoveOriginal}"
# Leaving a Bitlock opened from the Tools menu restarts through the selector: that is not a power-on, so on to Schwung.
if [ -e "$RETURN" ]; then
    rm -f "$RETURN"
    [ -x "$SCHWUNG_ENTRY" ] && exec "$SCHWUNG_ENTRY"
    exec "$ORIGINAL"
fi
[ -x "$DIR/standalone" ] && [ -x "$DIR/movy-host" ] || { [ -x "$SCHWUNG_ENTRY" ] && exec "$SCHWUNG_ENTRY"; exec "$ORIGINAL"; }
exec "$DIR/standalone" --boot
