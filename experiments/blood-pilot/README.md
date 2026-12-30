# Blood pilot: build the streaming lessons

Tests whether [Blood](https://github.com/anomalyco/blood) v0.0.28 (pre-alpha, MIT) can act as a
static site generator for this course. Experiment only: not used by `scripts/build.sh`, CI or deploy.

## Run

Needs Blood v0.0.28 on `PATH` (release archive; check it against the release `SHA256SUMS.txt`).
macOS also needs the Xcode Command Line Tools.

```sh
cd experiments/blood-pilot
blood test     # 4 tests
blood lint
./run.sh       # compile, split, build, then cmp each page with tracks/04-streaming
```

## How it works

- `split SRC WORK` reads the committed pages, takes every `<style>`/`<script>` body over 1,000 bytes
  that all pages share as a partial, and writes each page with `<!--@@pN@@-->` markers in its place.
- `build WORK OUT` expands the markers. An unknown or unterminated marker is an error.
- Partials and bodies are generated in a temporary directory and are not committed.

## Results

Measured once on an Apple M5, macOS 27.3.1, `--release`, with other work possibly running.

| Measure | Result |
|---|---|
| Pages byte-identical | 5 of 5 |
| Shared partials | 7, about 198 KB per page |
| Track size | 2.98 MB committed, 2.19 MB as partials plus bodies (27% less) |
| Compile, empty cache | 29 s |
| Recompile, no change / small edit | 0.6 s / 1.3 s |
| `split` run, median of 15 | 194 ms |
| `build` run, median of 15 | 61 ms |

## Verdict

Feasible for this narrow job, not worth adopting yet.

- For: std file and string functions were enough, with no dependency; ownership errors named the fix;
  tests run against an in-memory file system.
- Against: pre-alpha with no compatibility promise; a large toolchain to pin in CI; the job is plain
  string substitution that the existing tooling could do.
- Byte identity is expected by construction: the parts are cut from the pages being compared. It
  shows Blood reads, slices and writes them without loss, not that hand-edited templates would work.
- Not tried: templating of titles or navigation, `pkg/html`, other tracks, Linux or CI, the 76-page
  whole course.
- Toolchain note: `install.sh` was not found in the GitHub repo at `v0.0.28` or `main`, so the release
  archive was used directly.
