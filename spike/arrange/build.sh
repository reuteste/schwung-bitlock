#!/bin/sh
# Builds the arrange test; "build.sh install" also installs it, "build.sh remove" takes it out again.
set -eu
cd "$(dirname "$0")"
JAR="/Applications/Bitwig Studio.app/Contents/Java/bitwig.jar"
OUT="$HOME/Documents/Bitwig Studio/Extensions/BitlockArrangeTest.bwextension"
if [ "${1:-}" = remove ]; then rm -f "$OUT"; echo "removed: $OUT"; exit; fi
rm -rf build; mkdir -p build/gen/bitlock/arrange build/classes/META-INF/services run
cat > build/gen/bitlock/arrange/BuildInfo.java <<J
package bitlock.arrange;
final class BuildInfo { static final String RUN_DIR = "$PWD/run"; }
J
javac --release 21 -nowarn -cp "$JAR" -d build/classes src/bitlock/arrange/*.java build/gen/bitlock/arrange/*.java
echo bitlock.arrange.ArrangeTestDefinition > build/classes/META-INF/services/com.bitwig.extension.ExtensionDefinition
jar cf build/BitlockArrangeTest.bwextension -C build/classes .
[ "${1:-}" = install ] || exit 0
if [ -f "$OUT" ]; then rm "$OUT"; sleep 4; fi   # Bitwig reloads only when the file disappears first
cp build/BitlockArrangeTest.bwextension "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
echo "installed: $OUT"
