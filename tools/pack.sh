#!/bin/sh
# Builds everything and packs the files of a release into dist/: the Bitwig extension and Move's module.
set -eu
cd "$(dirname "$0")/.."
V=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' move/module.json)
f=extension/src/bitlock/BitlockDefinition.java; grep -q "\"$V\"" $f || { echo "$f is not $V"; exit 1; }
./extension/build.sh & a=$!; node move/build.mjs; wait $a
[ -f move/dist/bitlock-standalone/movy-host ] || { echo "run move/standalone/build-host.sh first"; exit 1; }
rm -rf dist; mkdir -p dist/pack; cp extension/build/Bitlock.bwextension dist/; cp -R move/dist/bitlock-standalone dist/pack/
cp LICENSE dist/pack/bitlock-standalone/
# Bitlock brings along Movy's host and Schwung's pages, both under the MIT licence
mkdir dist/pack/bitlock-standalone/licenses; cp ../schwung/LICENSE dist/pack/bitlock-standalone/licenses/schwung.txt; cp move/standalone/build/LICENSE-movy dist/pack/bitlock-standalone/licenses/movy.txt
cp ../schwung-movy/THIRD_PARTY_LICENSES.md dist/pack/bitlock-standalone/licenses/movy-third-party.md
# the compiler left this computer's folders in the texts of its error messages: dots of the same length instead
HERE="$(cd .. && pwd)/" perl -0777 -pi -e 's/\Q$ENV{HERE}\E/"." x length($&)/ge' dist/pack/bitlock-standalone/movy-host dist/pack/bitlock-standalone/movy-heal
if grep -rqa "$HOME" dist/pack extension/build/classes; then echo "a path of this computer is left"; exit 1; fi
COPYFILE_DISABLE=1 tar --format ustar --no-xattrs --no-mac-metadata --uid 0 --gid 0 --uname root --gname root -czf dist/bitlock-standalone-module.tar.gz -C dist/pack bitlock-standalone
# Schwung Manager reads release.json on main to find the newest version. Commit it once the release with these files is there
URL=https://github.com/reuteste/schwung-bitlock/releases/download/v$V
printf '{\n  "modules": {\n    "bitlock-standalone": { "version": "%s", "download_url": "%s" }\n  }\n}\n' "$V" "$URL/bitlock-standalone-module.tar.gz" > release.json
rm -rf dist/pack; echo "Bitlock $V"; (cd dist && shasum -a 256 *)
