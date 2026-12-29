#!/bin/sh
# Builds the modulation test; "build.sh install" also installs it, "build.sh remove" takes it out again.
set -eu
cd "$(dirname "$0")"
JAR="/Applications/Bitwig Studio.app/Contents/Java/bitwig.jar"
OUT="$HOME/Documents/Bitwig Studio/Extensions/BitlockModulationTest.bwextension"
if [ "${1:-}" = remove ]; then rm -f "$OUT"; echo "removed: $OUT"; exit; fi
rm -rf build; mkdir -p build/gen/bitlock/mod build/classes/META-INF/services run
cat > build/gen/bitlock/mod/BuildInfo.java <<J
package bitlock.mod;
final class BuildInfo { static final String RUN_DIR = "$PWD/run"; }
J
javac --release 21 -nowarn -cp "$JAR" -d build/classes src/bitlock/mod/*.java build/gen/bitlock/mod/*.java
echo bitlock.mod.ModTestDefinition > build/classes/META-INF/services/com.bitwig.extension.ExtensionDefinition
jar cf build/BitlockModulationTest.bwextension -C build/classes .
[ "${1:-}" = install ] || exit 0
if [ -f "$OUT" ]; then rm "$OUT"; sleep 4; fi   # Bitwig reloads only when the file disappears first
cp build/BitlockModulationTest.bwextension "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
echo "installed: $OUT"
