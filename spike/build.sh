#!/bin/sh
# Compiles against the installed Bitwig and installs the extension. Usage: build.sh [POLY_PARAM_ID...]
set -eu
cd "$(dirname "$0")"
JAR="/Applications/Bitwig Studio.app/Contents/Java/bitwig.jar"
OUT="$HOME/Documents/Bitwig Studio/Extensions/BitlockLockTest.bwextension"
rm -rf build; mkdir -p build/gen/bitlock/spike build/classes/META-INF/services run
ids=""; for p in "$@"; do ids="$ids\"$p\","; done
cat > build/gen/bitlock/spike/BuildInfo.java <<J
package bitlock.spike;
final class BuildInfo {
    static final String RUN_DIR = "$PWD/run";
    static final String[] POLY_PARAMS = { $ids };
}
J
javac --release 21 -nowarn -cp "$JAR" -d build/classes src/bitlock/spike/*.java build/gen/bitlock/spike/*.java
echo bitlock.spike.LockTestDefinition > build/classes/META-INF/services/com.bitwig.extension.ExtensionDefinition
jar cf build/LockTest.bwextension -C build/classes .
# Bitwig reloads a running extension only when its file disappears first.
rm -f "$OUT"; sleep 4
cp build/LockTest.bwextension "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
echo "installed: $OUT"
