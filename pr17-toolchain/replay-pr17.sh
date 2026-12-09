#!/bin/sh
set -eu
repo=$(git rev-parse --show-toplevel)
pack="$repo/pr17-toolchain"
work=$(mktemp -d "${TMPDIR:-/tmp}/doodle-pr17.XXXXXXXX")
printf 'Replay workspace: %s\n' "$work"
mkdir "$work/build" "$work/release" "$work/optimized"
git -C "$repo" archive ac3d259 index.html assets models data runtime licenses media README.md LICENSE .nojekyll probe.html coi-sw.js | tar -xf - -C "$work/build"
git -C "$repo" archive bedf74d index.html assets models | tar -xf - -C "$work/release"
for key in s0 s2 b s3 s4; do
    python3 "$pack/tools/reassemble_parts.py" "$work/release/models/apple-$key/vision-q8nbits.onnx" "$work/optimized/$key.onnx"
done
python3 "$pack/patches/build_fast.py" "$work/build" "$work/optimized"
for f in index.html assets/app-tFdHIbZ4.js assets/arena.worker-q8test.js; do
    cmp "$work/build/$f" "$work/release/$f"
    printf 'Exact match: %s\n' "$f"
done
python3 - "$work/build" "$work/release" <<'PY'
import json, pathlib, sys
for key in ('s0','s2','b','s3','s4'):
    path = pathlib.Path('models') / ('apple-' + key) / 'vision-q8nbits.onnx'
    manifests = [json.loads((pathlib.Path(d)/path).read_text().split('\n',1)[1]) for d in sys.argv[1:]]
    assert [(m['bytes'],m['sha256']) for m in manifests][0] == [(m['bytes'],m['sha256']) for m in manifests][1], key
print('All five model graph digests match.')
PY
printf 'Verified build: %s/build\n' "$work"
