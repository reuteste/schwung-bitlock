#!/bin/bash
# Compiles usb-sound.c for the Move into move/standalone/build/dsp.so, which movy-host loads by itself.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; X="${CROSS_PREFIX:-aarch64-unknown-linux-gnu-}"; mkdir -p "$HERE/build"
"${X}gcc" -O2 -Wall -Wextra -Werror -std=gnu11 -shared -fPIC -fvisibility=hidden -I"$HERE/../../../schwung/src/host" "$HERE/usb-sound.c" -o "$HERE/build/dsp.so"
v=$("${X}nm" -D "$HERE/build/dsp.so" | grep -o 'GLIBC_[0-9.]*' | sort -uV | tail -1)
case "$v" in GLIBC_2.3[6-9]*|GLIBC_2.[4-9]*) echo "dsp.so needs $v, the Move has 2.35"; exit 1 ;; esac
echo "built $HERE/build/dsp.so"
