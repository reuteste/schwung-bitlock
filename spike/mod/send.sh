#!/bin/sh
# Sends commands from stdin to the running extension and prints the answer. Usage: send.sh [timeout-seconds]
cd "$(dirname "$0")/run"
touch out.log; n=$(wc -l < out.log)
cat > cmd.tmp && mv cmd.tmp cmd.txt
i=0; max=$(( ${1:-20} * 10 ))
while [ $i -lt $max ]; do
  tail -n +$((n + 1)) out.log | grep -q '^DONE$' && break
  sleep 0.1; i=$((i + 1))
done
[ $i -lt $max ] || echo "(timed out)"
tail -n +$((n + 1)) out.log
