#!/bin/bash
# Compiles movy-host and its root helper from the schwung-movy checkout beside this one, unchanged, into move/standalone/build/.
# Then compiles Bitlock's own small sound engine, dsp.so (build-sound.sh). Run schwung-movy's own scripts/build-host.sh once before:
# it unpacks the pinned Schwung sources and QuickJS that are used here.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; MOVY="$(cd "$HERE/../../../schwung-movy" && pwd)"; OUT="$HERE/build"
. "$MOVY/scripts/lib/schwung-pin.sh"
SRC="$MOVY/host/build/schwung-$SCHWUNG_PIN_TAG"; QJS="$SRC/libs/quickjs/quickjs-2025-04-26"; X="${CROSS_PREFIX:-aarch64-unknown-linux-gnu-}"
[ -f "$QJS/libquickjs.a" ] || { echo "run $MOVY/scripts/build-host.sh first"; exit 1; }
SHA="$(git -C "$MOVY" rev-parse --short HEAD)"; FLOOR=$(grep -o "SCHWUNG_FLOOR = '[^']*'" "$MOVY/src/renderer/schwung-floor.ts" | cut -d"'" -f2)
mkdir -p "$OUT"
"${X}gcc" -I"$MOVY/link" -O2 -g -Wall -std=gnu11 -pthread -DSCHWUNG_TAG="\"$SCHWUNG_PIN_TAG\"" -DMOVY_COMMIT="\"$SHA-bitlock\"" -DSCHWUNG_FLOOR="\"$FLOOR\"" \
    -I"$MOVY/host" -I"$SRC/src" -I"$SRC/src/host" -I"$QJS" "$MOVY"/host/*.c \
    "$SRC/src/host/js_display.c" "$SRC/src/host/js_host_common.c" "$SRC/src/host/unified_log.c" "$SRC/src/host/speaker_eq.c" \
    -L"$QJS" -lquickjs -lm -ldl -lrt -lpthread -rdynamic -o "$OUT/movy-host"
"${X}gcc" -O2 -Wall -std=gnu11 -I"$MOVY/host" "$MOVY/host/heal/heal.c" -o "$OUT/movy-heal"
cp "$MOVY/LICENSE" "$OUT/LICENSE-movy"
for b in movy-host movy-heal; do
    v=$("${X}nm" -D "$OUT/$b" | grep -o 'GLIBC_[0-9.]*' | sort -uV | tail -1)
    case "$v" in GLIBC_2.3[6-9]*|GLIBC_2.[4-9]*) echo "$b needs $v, the Move has 2.35"; exit 1 ;; esac
done
echo "built $OUT/movy-host from movy $SHA"
"$HERE/build-sound.sh"
