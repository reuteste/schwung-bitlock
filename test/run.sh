#!/bin/sh
# All tests that need neither Bitwig nor a Move.
set -eu
cd "$(dirname "$0")/.."
JAR="/Applications/Bitwig Studio.app/Contents/Java/bitwig.jar"
OUT="$(mktemp -d)"; trap 'rm -rf "$OUT"' EXIT
./extension/build.sh & a=$!; node move/build.mjs; wait $a
javac -nowarn -cp "$JAR:extension/build/classes" -d "$OUT" test/*.java test/bitlock/*.java
cp -R extension/build/classes/bitlock/. "$OUT/bitlock/"
# independent parts, side by side
node test/link.test.mjs "$OUT" > "$OUT/1.txt" 2>&1 & a=$!
node test/module.test.mjs > "$OUT/2.txt" 2>&1 & b=$!
node test/seq.test.mjs > "$OUT/3.txt" 2>&1 & c=$!
java -cp "$OUT:$JAR" RunSequencer > "$OUT/4.txt" 2>&1 & d=$!
node test/standalone.test.mjs > "$OUT/5.txt" 2>&1 & e=$!
node test/pages.test.mjs > "$OUT/6.txt" 2>&1 & g=$!
node test/screens.test.mjs > "$OUT/7.txt" 2>&1 & h=$!
node test/slices.test.mjs > "$OUT/8.txt" 2>&1 & i=$!
node test/chords.test.mjs > "$OUT/9.txt" 2>&1 & j=$!
node test/shapes.test.mjs > "$OUT/10.txt" 2>&1 & k=$!
node test/medium.test.mjs > "$OUT/11.txt" 2>&1 & l=$!
node test/sound.test.mjs > "$OUT/12.txt" 2>&1 & o=$!
node test/mono.test.mjs > "$OUT/14.txt" 2>&1 & r=$!
node test/gallery.test.mjs > "$OUT/15.txt" 2>&1 & s=$!
(cc -O1 -Wall -Wextra -Werror -fsanitize=address,undefined -I../schwung/src/host test/usb-sound.test.c move/standalone/usb-sound.c -o "$OUT/usb-sound" && "$OUT/usb-sound") > "$OUT/13.txt" 2>&1 & q=$!
bad=0; for p in $a $b $c $d $e $g $h $i $j $k $l $o $q $r $s; do wait $p || bad=1; done
cat "$OUT"/[1-9].txt "$OUT"/1[0-5].txt
[ $bad = 0 ] || { echo "FAILED"; exit 1; }
echo "all passed"
