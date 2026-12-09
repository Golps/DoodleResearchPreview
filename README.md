# Doodle Research Preview: editable files and build maintenance

The live GitHub Pages site stays on `main`. This branch is a maintenance archive with two deliberately separate pieces:

- **`original-vite/`** is the original editable React/Vite workspace recovered from the local project on November 1, 2026. It rebuilds the original preview, not the live November 12 build.
- **`pr17-toolchain/`** contains the patch workflow used to maintain the compiled app through [PR #17](https://github.com/Golps/DoodleResearchPreview/pull/17). Subsequent work was done directly against the bundle; there is no corresponding newer unminified React/Vite project in the recovered files.

The compiled assets and models remain in public Git history. This branch does not duplicate generated binaries, dependency folders, local certificates, or private working files. Existing third-party terms apply; see the notices and licenses in the published build. No new license is granted here for third-party code, models, or data.

## Rebuild the original Vite project

Use a normal (non-shallow) clone that includes `main` and `source`. Downloading the `source` branch as a ZIP does not include the required public build history. Start on the `source` branch:

```sh
git fetch origin main
assets_dir="$(mktemp -d)"
git archive 36522e8 data models runtime licenses | tar -xf - -C "$assets_dir"
cd original-vite
python3 restore-assets.py "$assets_dir"  # Python 3.9+
npm ci
npm run typecheck
unset DOODLE_BASE DOODLE_OUT DOODLE_PAGES
npm run build
npm start -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173/` after starting the server. This reads the original public build's split assets, verifies their hashes, and reconstructs the Vite inputs locally. If you need an export for the original Pages URL prefix, build it separately with `DOODLE_BASE=/DoodleResearchPreview/ DOODLE_PAGES=1 npm run build`; the local preview above serves at `/`. For the latest live version, use the patch workflow below instead.

## Replay the November 12 release

Run `sh pr17-toolchain/replay-pr17.sh` from this branch in a normal clone. It applies the final PR #17 release patch to its public predecessor (`ac3d259`), using the five checksummed optimized graphs already in the release (`bedf74d`). It verifies the resulting HTML, app bundle, and worker bundle against the release and checks the five graph digests. It never writes to the checkout or deploys. Python 3.9+ and about 1.5 GB of scratch space are needed. The successful scratch build path is printed at the end.

For further live-version edits, start from the compiled `main` build and use the patch scripts as the maintenance entry point; do not deploy the original Vite output in its place. The script `efficiency/optimize_graph.py` documents how the optimized graphs were produced; the replay uses the already-verified graphs and does not rerun model optimization. Earlier exported patches (`build_v4.py`, `build_ui.py`, `build_cpu.py`, and the word-bank helper) are included for reference. They were not replayed end-to-end in this archive.
