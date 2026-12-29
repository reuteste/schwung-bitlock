#!/bin/sh
# Builds the Bitwig extension; "build.sh install" also installs it.
set -eu
cd "$(dirname "$0")"
JAR="/Applications/Bitwig Studio.app/Contents/Java/bitwig.jar"
OUT="$HOME/Documents/Bitwig Studio/Extensions/Bitlock.bwextension"
rm -rf build; mkdir -p build/classes/META-INF/services
javac --release 21 -nowarn -cp "$JAR" -d build/classes src/bitlock/*.java
echo bitlock.BitlockDefinition > build/classes/META-INF/services/com.bitwig.extension.ExtensionDefinition
cp ../LICENSE build/classes/META-INF/
jar cf build/Bitlock.bwextension -C build/classes .
if [ "${1:-}" = install ]; then
    # Bitwig reloads a running extension only when its file disappears first.
    if [ -f "$OUT" ]; then rm "$OUT"; sleep ${GAP:-4}; fi
    cp build/Bitlock.bwextension "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
    echo "installed: $OUT"
fi
