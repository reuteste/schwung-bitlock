# Lock test

Throwaway Bitwig extension that tested `NoteStep.setModulation`. Results are in `../PLAN.md`.

- `./build.sh F1FREQ FILTER_TYPE` compiles against the installed Bitwig and installs it.
- `./send.sh` sends commands (one per line on stdin) and prints the answers. The commands are
  in `run()` in `src/bitlock/spike/LockTest.java`.
- It must be enabled in Bitwig under Settings > Controllers as Generic / Lock Test.
- It edits only tracks whose name starts with `LOCKTEST`.
