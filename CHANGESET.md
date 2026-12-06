# CHANGESET — 0.9.3 → 0.10.0 (moving tasks by holding them; task groups, optional)

Baseline: the **0.9.3** package delivered on 2026-12-03. Target: 0.10.0, **same data format (schema 7)**: nothing is converted. Nothing is deployed by this package.

If your GitHub repository has an **older** version than 0.9.3, upload the **full** 0.10.0 package instead of the changed-files package.

## Added (3)
- `i18n-v10.js`: new Russian texts (task groups). **The app needs this file.**
- `tests-v10.js`: unit tests for 0.10.0
- `e2e-v10-test.py`: click-through test for 0.10.0

## Modified (21)
**App files (upload these):**
- `app.js`: holding a task lifts it and moves it; holding and letting go opens its menu; task groups (switch, view, sheets)
- `actions.js`: moving tasks; creating, renaming and deleting groups; a task's group
- `schema.js`: groups in the settings and `groupId` on a task are checked when data is loaded
- `selectors.js`: tasks by group
- `components.js`: task rows that can be moved; «Группа» in the task editor
- `view-today.js`, `view-tasks.js`: which tasks can be moved; «По датам / По группам»
- `view-sheets.js`: group sheets; the task editor gets «Группа» when groups are on
- `view-settings.js`: «Группы задач» switch
- `i18n.js`: loads `i18n-v10.js`
- `app.css`: group view
- `version.js`: 0.10.0
- `sw.js`: 0.10.0 and the new file (**upload this one last**)

**Tests and documents (good to keep in the repository, the app does not need them):**
- `tests.js`, `e2e-v5-test.py`
- `CHANGELOG.md`, `DECISIONS.md`, `README.md`, `ROADMAP.md`, `TESTING.md`, `CHANGESET.md`

## Deleted
None.

## How to upload to GitHub (no programming needed)
1. **Save a backup first** in the installed app: ⚙ → «Копии и данные» → «Сохранить копию».
2. Unzip the package on a computer. The changed-files ZIP has only the files above; the full ZIP has everything.
3. On github.com, open your repository → **Add file → Upload files**. Drag in the files **from inside the unzipped folder**, keeping the same names, in the repository root (next to `index.html`).
4. Upload everything **except `sw.js`** and press «Commit changes». Then upload **`sw.js` alone** in a second commit.
5. Wait 1–2 minutes, open the app and tap «Обновить». Do **not** delete the app from the Home Screen or clear Safari's website data.
6. ⚙ → «Копии и данные» should show 0.10.0.
