# CHANGESET — 0.10.0 → 0.10.1 («Завершить день» on the evening screen, swipe back, no focus ring)

Baseline: the **0.10.0** package delivered on 2026-12-03. Target: 0.10.1, **same data format (schema 7)**: nothing is converted. Nothing is deployed by this package.

If your GitHub repository has an **older** version than 0.10.0, upload the **full** 0.10.1 package instead of the changed-files package.

## Added
None.

## Modified (14)
**App files (upload these):**
- `view-evening.js`: the evening's button is «Завершить день»
- `app.js`: «Завершить день» from the evening screen, then «Сегодня»; swipe to the right to go back
- `app.css`: no focus frame on text fields; the page moving with the finger
- `version.js`: 0.10.1
- `sw.js`: 0.10.1 (**upload this one last**)

**Tests and documents (good to keep in the repository, the app does not need them):**
- `e2e-v10-test.py`: new tests for the evening screen, swiping back and the focus frame
- `e2e-v5-test.py`: finds the evening screen without its old «Закрыть» button
- `upgrade-test.py`: compares version numbers as numbers (0.10 after 0.9)
- `CHANGELOG.md`, `DECISIONS.md`, `README.md`, `ROADMAP.md`, `TESTING.md`, `CHANGESET.md`

## Deleted
None.

## How to upload to GitHub (no programming needed)
1. **Save a backup first** in the installed app: ⚙ → «Копии и данные» → «Сохранить копию».
2. Unzip the package on a computer. The changed-files ZIP has only the files above; the full ZIP has everything.
3. On github.com, open your repository → **Add file → Upload files**. Drag in the files **from inside the unzipped folder**, keeping the same names, in the repository root (next to `index.html`).
4. Upload everything **except `sw.js`** and press «Commit changes». Then upload **`sw.js` alone** in a second commit.
5. Wait 1–2 minutes, open the app and tap «Обновить». Do **not** delete the app from the Home Screen or clear Safari's website data.
6. ⚙ → «Копии и данные» should show 0.10.1.
