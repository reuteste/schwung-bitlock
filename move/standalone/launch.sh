#!/bin/sh
# Installed as <module>/standalone. From the Tools menu without an argument, from boot-entry.sh with --boot.
# It must exec movy-host: at boot this process is the one the Move supervises.
DIR="$(cd "$(dirname "$0")" && pwd)"; S="${SCHWUNG_DIR:-/data/UserData/schwung}"
LOG="$S/bitlock-host.log"; rm -f "$LOG" 2>/dev/null; : 2>/dev/null >"$LOG" || LOG=/dev/null
exec >"$LOG" 2>&1
case "${1:-}" in ""|--boot) ;; *) echo "unknown argument $1"; exit 2 ;; esac
echo "launch: ${1:-tools} uid=$(id -u)"

# the helper that gives the hardware thread its priority; schwung-heal installs it as root
mkdir -p "$DIR/bin"; [ "$(id -u)" = 0 ] && chown ableton:users "$DIR/bin"
if [ ! -u "$DIR/bin/heal" ] || ! cmp -s "$DIR/movy-heal" "$DIR/bin/heal"; then
    cp "$DIR/movy-heal" "$DIR/bin/heal.new" && [ -u "$S/bin/schwung-heal" ] && "$S/bin/schwung-heal"
fi

# at power-on nothing else starts these: the module page and the screen mirror
running() { for p in $(pidof "$1" 2>/dev/null); do grep -q "$1" "/proc/$p/cmdline" 2>/dev/null && return 0; done; return 1; }
if [ -x "$S/schwung-manager" ] && ! running schwung-manager; then "$S/schwung-manager" -port 7700 -roots /data/UserData/ >>"$S/schwung-manager.log" 2>&1 & echo $! >"$S/schwung-manager.pid"; fi
if [ -x "$S/display-server" ] && ! running display-server; then "$S/display-server" >/dev/null 2>&1 & fi

if [ -z "${1:-}" ]; then R="${BITLOCK_SHM:-/dev/shm}/.bitlock-return"; : >"$R"; chmod 666 "$R" 2>/dev/null; [ "$(id -u)" = 0 ] && chown ableton:users "$R"; fi
exec "$DIR/movy-host" ${1:+"$1"}
