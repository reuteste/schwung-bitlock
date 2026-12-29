#!/bin/sh
# Builds the test extension; "build.sh install" also installs it, "build.sh remove" takes it out again.
set -eu
cd "$(dirname "$0")"
APP="/Applications/Bitwig Studio.app/Contents"
OUT="$HOME/Documents/Bitwig Studio/Extensions/BitlockDeviceNames.bwextension"
if [ "${1:-}" = remove ]; then rm -f "$OUT"; echo "removed: $OUT"; exit; fi
rm -rf build; mkdir -p build/gen/bitlock/names build/classes/META-INF/services run
cat > build/gen/bitlock/names/BuildInfo.java <<J
package bitlock.names;
final class BuildInfo { static final String DIR = "$PWD", DEVICES = "$APP/Resources/Library/devices"; }
J
javac --release 21 -nowarn -cp "$APP/Java/bitwig.jar" -d build/classes src/bitlock/names/*.java build/gen/bitlock/names/*.java
echo bitlock.names.NamesDefinition > build/classes/META-INF/services/com.bitwig.extension.ExtensionDefinition
jar cf build/BitlockDeviceNames.bwextension -C build/classes .
[ "${1:-}" = install ] || exit 0
if [ -f "$OUT" ]; then rm "$OUT"; sleep 4; fi   # Bitwig reloads only when the file disappears first
cp build/BitlockDeviceNames.bwextension "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
echo "installed: $OUT"
