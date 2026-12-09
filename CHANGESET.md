# CHANGESET — 0.10.1 → 0.10.2 (the day of «Новые дела»: no date, any date, no new buttons)

Baseline: **0.10.1**, uploaded to GitHub on 2026-12-08. Target: 0.10.2, **same data format (schema 7)**: nothing is converted.

If your GitHub repository has an **older** version than 0.10.1, upload the **full** 0.10.2 package instead of the changed-files package.

## Added
None.

## Modified (16)
**App files (upload these):**
- `view-sheets.js`: «Новые дела»: the date line opens the phone's calendar; tapping the chosen day again means no date
- `app.js`: the chosen day of «Новые дела» (today, tomorrow, a picked date or none); the «Начинать без даты» setting
- `view-settings.js`: «Новые дела → Начинать без даты»
- `app.css`: the date line
- `i18n-v10.js`: new Russian texts
- `version.js`: 0.10.2
- `sw.js`: 0.10.2 (**upload this one last**)

**Tests and documents (good to keep in the repository, the app does not need them):**
- `e2e-v10-test.py`: a new test for the day of «Новые дела»
- `e2e-v5-test.py`, `e2e-v8-test.py`: follow the new date line and button names
- `CHANGELOG.md`, `DECISIONS.md`, `README.md`, `ROADMAP.md`, `TESTING.md`, `CHANGESET.md`

## Deleted
None.

## How to upload to GitHub (no programming needed)
1. **Save a backup first** in the installed app: ⚙ → «Копии и данные» → «Сохранить копию».
2. Unzip the package on a computer. The changed-files ZIP has only the files above; the full ZIP has everything.
3. On github.com, open your repository → **Add file → Upload files**. Drag in the files **from inside the unzipped folder**, keeping the same names, in the repository root (next to `index.html`).
4. Upload everything **except `sw.js`** and press «Commit changes». Then upload **`sw.js` alone** in a second commit.
5. Wait 1–2 minutes, open the app and tap «Обновить». Do **not** delete the app from the Home Screen or clear Safari's website data.
6. ⚙ → «Копии и данные» should show 0.10.2.
