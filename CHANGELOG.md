# Changelog

## 0.10.2 — 2026-12-09 — the day of «Новые дела»: no date, any date (no new buttons)

Built on 0.10.1. Same address, same storage keys, same data format (schema 7).

A compromise between the owner («не люблю много кнопок», «Сегодня» first) and a tester (a calendar to pick a date, and «без даты» when nothing is chosen):

- **Nothing changes by default.** «Сегодня / Завтра», starting on «Сегодня».
- **Tap the chosen button again:** nothing is chosen, the line above says «Без даты», and the tasks go to «Задачи» → «Без даты».
- **Tap «На пт, 9 окт»** (now with a small calendar mark and a dotted underline): the phone's own calendar opens, and any day can be picked. «Сбросить» there means «без даты». Picking tomorrow lights «Завтра».
- **⚙ → «Настройки» → «Новые дела» → «Начинать без даты»:** for whoever prefers it, nothing is chosen at first. Kept on this device only (not in the data or backups).
- A day written in the line itself still wins. «Как текст» for a line with a time follows the chosen day. From the Calendar on another date, the line shows that day and can be changed the same way.

## 0.10.1 — 2026-12-07 — «Завершить день» on the evening screen, swipe back, no focus ring

Built on 0.10.0. Same address, same storage keys, same data format (schema 7).

- **«Закрыть» on «Вечер» is now «Завершить день» (owner's request).** She pressed «Закрыть» and expected the next day to start. The button now ends the day: the usual question names both days, then the evening closes and «Сегодня» shows the next day. When the day is already finished, there is no button.
- **Swipe to the right to go back (owner's request).** On every screen with «‹ …» at the top (Вечер, Настройки, Копии и данные, О приложении, a list, a goal), the page follows the finger to the right and goes back past a third of the width or with a quick flick.
  - A short swipe springs back. On a task, a swipe still indents it, but from the very left edge it always goes back.
  - On the five main tabs nothing changes.
  - This is how to leave «Вечер» without ending the day, besides «‹ Сегодня» at the top.
- **No blue frame around text fields (owner's report: it was cut off at the edges of a panel).** Typing shows the caret. Buttons reached with a keyboard still show their focus frame.

## 0.10.0 — 2026-12-03 — move tasks by holding them; task groups (optional)

Built on 0.9.3. Same address, same storage keys, **same data format (schema 7)**: nothing is converted. Groups are kept in the settings and on the tasks, so an older version opening the same data keeps them untouched.

- **Move tasks by holding them (owner's request).** On «Сегодня» and in «Задачи», hold a task still for a moment: it lifts. Move it up or down and let go: the new order is saved. Tasks move within their own day or section (for example «Без даты», or one day of this week); finished tasks stay at the bottom.
  - Holding a task and letting go **without moving** opens its menu, as a long press did before.
  - A quick tap still opens the task, a sideways swipe still indents it, and moving the finger straight away still scrolls the page.
  - Not in the Calendar, the evening overview or the reviews.
- **Task groups, an optional feature (feedback).** Off by default: until it is switched on, nothing changes. ⚙ → «Настройки» → «Группы задач» → «Объединять задачи в группы».
  - A task gets a «Группа» field (with «Новая группа…»).
  - «Задачи» gets «По датам / По группам». «По группам» shows each group with its tasks and their dates, then «Без группы». Each group has «Добавить дело» (tasks without a date, straight into the group) and «Ещё» → «Переименовать», «Удалить группу».
  - Deleting a group keeps its tasks; they just have no group.
  - «Сегодня» does not change.
  - Switching the feature off hides the groups and keeps them for when it is switched on again.
  - A repeating task does not carry a group.

## 0.9.3 — 2026-12-03 — questions inside the app, names in full width, waiting by person

Built on 0.9.2. Same address, same storage keys, **same data format (schema 7)**: nothing is converted.

- **Fixed: «Завершить день» did nothing on the iPhone (owner's report).** The question «Завершить …?» used the phone's own confirm() window, and the phone did not show it, so the answer was taken as «Cancel». Every question is now asked by the app itself, in a panel at the bottom: «Завершить день», «Удалить?», «Убрать пункт?», moving all tasks to tomorrow, removing a category, loading or restoring a copy, and the rest. «Отмена», ✕ or a tap on the dimmed area goes back to where you were, with anything you had typed still there. The panel follows the light or dark look of the app.
- **The name is easy to edit (feedback).** In the task, event, waiting, list item, step and repeat editors, the name is now a full-width box under its label. A long name wraps and is seen in full, and the box grows with it. Enter still saves. A pasted line break becomes a space.
- **«Ожидаю от других» by person (feedback).** When several open items wait for the same person, they are shown together under the name, which can be folded. The name is matched without caring about capital letters, extra spaces or «ё». Names you have used are suggested when typing «От кого». Nothing in the data changes.

## 0.9.2 — 2026-11-19 — move rows by holding them

Built on 0.9.1. Same address, same storage keys, **same data format (schema 7)**: nothing is converted.

- **Change the order in ordinary lists and in a goal's steps (owner's request).** Hold a row still for a moment: it lifts. Move it up or down: the other rows make room. Let go: the new order is saved. Moving the finger right away still scrolls the page, and a quick tap still opens the row.
  - Lists: unfinished items can be moved within their own list and category. Finished items stay at the bottom. Templates can be reordered too.
  - Goals: on the goal's own screen. «Выше / Ниже» in the step's window still work.
  - Not in «Задачи», «Дом» or «Купить»: those keep their own order.

## 0.9.1 — 2026-11-19 — calmer editors

Built on 0.9.0. Same address, same storage keys, **same data format (schema 7)**: nothing is converted.

- **Less visual noise (owner's request).** The task editor, the event editor and the event card no longer show a row of buttons of different sizes. There is one wide «Сохранить» (closing is the ✕ at the top), then one list of equal rows, the same as the long-press menu, with «Удалить» last in red:
  - task editor: Повторять, Сделать событием, Другие действия, Удалить;
  - event card: Изменить, Повторять, Сделать задачей, Удалить;
  - repeating items: «Изменить повтор» instead of «Повторять», and no «Сделать …».
- The event editor no longer offers «Сделать задачей» for a repeating event (it was still there after 0.9.0).

## 0.9.0 — 2026-11-18 — repeat in words, delete all at once

Built on 0.8.1. Same address, same storage keys, **same data format (schema 7)**: nothing is converted.

**What changed for you**
- **Repeat in words.** In «Новые дела», write for example «Тренировка в зале каждый вторник, четверг и субботу до 21/12». It becomes a repeating task that appears on each of those days until 21 December; the Calendar shows the coming ones in advance. Also «по будням», «по выходным», «каждые 3 дня», «каждый месяц», «раз в неделю», «до 21 декабря». With a time («… в 20:44») the app asks «задача или событие?».
- **Delete all times at once.** «Удалить» on a repeating task or event asks «Только это» or «Это и все следующие» («Весь повтор» on the first time). Past times stay in the history.
- **«Удалить» is right in the event card and in the task editor**, no need to go through «Изменить».
- **Fixed:** repeating events offered «Сделать задачей», which then failed. The button is gone for them.

**Known limits:** nothing was tested on a real iPhone/Safari; see `TESTING.md`.

## 0.8.1 — 2026-11-18 — no more «↻»

Built on 0.8.0. Same address, same storage keys, **same data format (schema 7)** — nothing is converted.

- The circular arrow «↻» is gone everywhere: in front of repeating events and rule names, in task rows, in search results, in the Calendar's and the evening's «Повторы», in the «Повторы ждут ответа» card and in «Повторяется: …» (owner's request). A repeating task or event now looks like any other; «Повторяется: …» in its card and «Изменить повтор» still say that it repeats.

## 0.8.0 — 2026-11-18 — «Завтра» and «Повторять»

Built on 0.7.0. **Same address, same storage keys, same installed app.** The data format moves from schema 6 to **7** (two optional fields); your data is converted automatically after a full copy is kept. Older versions show newer data read-only.

**What changed for you**
- **«Новые дела»: «Сегодня / Завтра».** Under the text box. Choose «Завтра» and every line without its own date goes to tomorrow — handy for writing tomorrow's list in the evening. It starts on «Сегодня» each time. A date written in a line still wins.
- **«Повторять»** in an event's card, in a task's editor and in the long-press menus: every day, every week, **on chosen weekdays** (e.g. пн и чт), every 2 weeks, every month, every year, with an optional end date. The event or task itself becomes the first one — no duplicate, its preparation list stays. Afterwards the card shows «↻ Повторяется: …» and «Изменить повтор».
- **Several weekdays in one rule** — also in «Задачи → Повторяющиеся задачи → ＋».
- Deleting a rule keeps the task or event it started from.
- The rule editor's «Конец» and «Закончить после» no longer overlap on a phone.

**Language:** English is paused; new texts appear in Russian even in English mode.

**Not done (owner's decision):** notifications.

**Known limits:** nothing was tested on a real iPhone/Safari; see `TESTING.md`.

## 0.7.0 — 2026-11-15 — «Цели»: goals with steps, without pressure

Built on 0.6.0. **Same address, same storage keys, same installed app.** The data format moves from schema 5 to **6** (one new collection, `goals`); your data is converted automatically after a full copy is kept (⚙ → «Копии и данные»). Older versions of the app will show newer data read-only.

**What changed for you**
- **A fifth tab «Цели».** A goal has a name, an optional note (ideas, books, links — web addresses become tappable) and steps in the order you write them. «＋» on the Goals screen makes a goal (steps one per line); «＋» inside a goal adds steps. Tick a step: it stays in its place, struck through, and the next one is marked «следующий шаг». Tap a step to rename it, move it up/down or delete it. «···» in a goal: rename, note, pause, goal reached, delete.
- **In «Задачи»** one folded line «Шаги к целям · N» (after «На этой неделе») holds the next step of every goal in work. Ticking it there is the same as ticking it in the goal; Undo works.
- **No pressure:** steps have no dates or deadlines, never become «хвосты», are never moved or counted; a goal can be **paused** (its step leaves «Задачи»); «Сегодня» and the reviews do not show goals.
- **Search** also finds goals (name or note) and their steps.
- «Удалённые» now names deleted repeating rules, waiting items and templates properly (they showed technical keys).

**Safety:** goals are in backups, imports, rollback copies, the lost-records check and the 30-day «Удалённые»; cleanup never touches them; a broken goal or step from an imported file is quarantined, not dropped.

**Not changed:** everything else from 0.6.0 (Tasks screen, search, undo, recurrence, cleanup, lists, Home/Buy, templates, Tails, Waiting for Others, planning day, language, theme, offline).

**Known limits:** nothing was tested on a real iPhone/Safari; see `TESTING.md`.

## 0.6.0 — 2026-10-11 — Current work first, search, undo, repeats with end dates, quarterly tidy-up

Built on the 0.5.2 recovery release, not rebuilt. **Same address, same storage keys, same installed app.** The data format moves from schema 4 to **5** (new optional fields only); your data is converted automatically after a full copy is kept (⚙ → «Копии и данные»). Older versions of the app will show newer data read-only.

**What changed for you**
- **Задачи** is now a view of current work: **Без даты** (always first, with a small «+» that opens a multi-line field; one line = one task), **На этой неделе** (Mon–Sun, grouped by day) and a folded **Позже**. Finished tasks and old weeks are no longer listed here; they stay in the Calendar and in Search, and unfinished old tasks still come back through «Хвосты».
- **Поиск** (magnifier in the header of Задачи): type a word and find tasks and events of any month, finished or not, newest first. Tap a result: the Calendar opens on that day and the record is briefly highlighted (an undated task opens its editor).
- **Повторы:** optional end date; **repeating events**; monthly rules «second Tuesday» / «last Friday»; deleting one occurrence of a repeating event skips it for good.
- **Отменить:** a small bar for a few seconds after ticking/unticking, moving or deleting. It disappears if the record was changed meanwhile.
- **Списки:** search inside an opened list (items and categories). **Подготовка к событию:** unfinished items above finished ones (display only).
- **Очистка (раз в ~3 месяца):** a calm card on «Сегодня» — «Пора навести порядок?» (Save Backup / Review Old Records / Delete All Old Records / Remind Me in One Month). Nothing is ever deleted by itself; removal needs a saved backup and a final confirmation; unfinished work, future events, repeating rules, Home/Buy, templates and records marked «Хранить всегда» are never touched. ⚙ → «Очистка старых записей» opens the same screen at any time.

**Safety:** search and the cleanup screen only read; the reminder state is per device and not part of backups; imports and migrations validate every new field; the upgrade keeps a rollback copy.

**Not changed:** local-only storage, four tabs, ＋, ⚙, round checkboxes, quiet rows, long-press menus, indent gesture, planning day and End Day, Tails and evening review, Waiting for Others, conversions, Home → Buy, templates, language and theme, backups/import, offline operation. No text-size setting, no Projects tab, no drag-and-drop.

**Also fixed:** the repository's `e2e-v5-test.py` had lost its final runner section; it is complete again.

**Known limits:** see `TESTING.md` §3 and `DECISIONS.md` B14 (400-day horizon for repeating events; the app's own older safety copies still hold removed records until they rotate out; nothing was tested on a real iPhone/Safari).

## 0.5.2 — recovery from broken 0.5.1 (2026-10-10)

- Uses Claude’s latest tested 0.5.0 code as the base, preserving the requested minimal UI.
- Corrects the duplicate `taskList` declaration that prevented 0.5.1 from starting.
- Activates the completed 0.5.2 service worker automatically because the broken 0.5.1 cannot display the normal update prompt.
- No changes to stored-data schema or storage keys.
- Browser verification on an iPhone/Safari remains required.

# (earlier versions)

## 0.5.0 — 2026-10-10 — Calm redesign: view first, edit only when asked

Built on 0.4.0, not rebuilt. **Same address, same storage keys, data format still schema 4** — there is no migration: your existing data opens as it is (verified field by field, see `TESTING.md`). New data fields are optional; 0.4.0 code that opens data written by 0.5.0 keeps them (checked).

**What changed for you**
- **Four tabs at the bottom** — Сегодня, Календарь, Задачи, Списки — compact and fixed. «Прогресс» and «Данные» are no longer tabs: **Данные, Настройки, Вечер, О приложении** are in the ⚙ at the top right (with language, appearance, «Завершить день»). Projects are hidden but their data and screen are kept; the item «Прогресс» appears in ⚙ only while you have projects (a first project can no longer be created from the screen — see `DECISIONS.md` B11).
- **«Сегодня»** shows the weekday and the planning date at the top left; below: the day's checklist, a **folded «Хвосты»** section (same four decisions per task; «Оставить как есть» is in the task's long-press menu), a quiet link to «Вечер», and **«Ожидаю от других»** at the very bottom. The backup reminder is a small chip.
- **«＋» (bottom right, above the tabs)** is the only way to add: a multi-line field; every non-empty line becomes one task; one «Добавить» saves all. Explicit dates in the text still win; otherwise a task from Today gets the planning day and a task from the Calendar gets the selected real date. A clock time still asks «Задача / Событие / Только название». Inside a list, «＋» adds items (several per line); on «Списки» it creates lists.
- **Rows are quiet:** a round checkbox, the title and a small date/time — no «···» button and no divider lines (spacing only). The app menu is a **⚙ gear** at the top right. **Finished items sink** below the unfinished ones of the same group in Сегодня, Задачи and ordinary lists (display only; unticking puts them back; event preparation unchanged). Tap a title to edit. Long press (or right click) opens the same menu: Изменить, Перенести (сегодня / на неделю / без даты / своя дата), Дублировать, Ожидаю от других, Сделать событием, Удалить. Rescheduling never touches the deadline.
- **Задачи:** groups «По дням / По неделям / Без даты»; recurring tasks sit folded at the bottom, and «Добавить повтор» opens a sheet.
- **One-level indent by swiping right** (left removes), for several tasks at once; saved; cleared when an unfinished task becomes a tail or is moved to another date. No handles, no drag-and-drop.
- **Списки:** an index — **Купить** (generated), **Дом**, then your lists with counts. A list opens on its own screen with back navigation and collapsible category headings; management (rename, categories, save as template, delete) is in its «···». The new-list sheet offers blank / from template / template management; built-in «Супермаркет» and «Чемодан» and your templates are kept; a list made from a template never changes the template.
- **Дом (home inventory)** — three states: Есть / Заканчивается / Закончилось. Only «Закончилось» items appear in **Купить**; ticking one in Купить sets it back to «Есть» (nothing is deleted or duplicated). Your own lists named «Купить» or «Дом» are kept and are never merged with these.
- **Календарь:** the selected day is a compact list with the same simplified rows and long-press menus; no permanent forms or date buttons. **Task ↔ event** conversion from the menu keeps the title, date, time and notes; whatever would be lost (deadline, completion, repeat, preparation…) is listed and needs a confirmation; the original is soft-deleted, so nothing is duplicated and it can be restored.
- **Подготовка к событию:** an optional, collapsed checklist inside the event («Добавить подготовку»), with a done/total count; items can be added, edited, ticked, deleted.
- Sheets (bottom panels) replace inline forms; keyboard- and safe-area-aware; Escape and tapping outside close them; what you typed is kept when a save is refused.

**Unchanged and re-tested:** morning/evening tails with remembered decisions and no auto-rescheduling, waiting for others, recurrence, calendar month/year, evening overview, planning day, separate deadlines, RU/EN (manual choice, never the device language), light/dark/system, offline/PWA, local-only privacy, 5 daily copies + 5 rollback copies, export/import/recovery, all older migrations.

**Found by the tests and by an independent review, fixed before release:** an invisible «Удалить» in the menus (contrast 1.0); completed-task text contrast 4.4 → 5; editing an item of an untouched built-in template failed; a refused save threw away the typed text; 14 messages sent you to the removed «Данные» tab (now name ⚙ → «Копии и данные»); duplicate and «Сделать событием» dropped a task's reminder, «Ожидаю от других» dropped the deadline; «Вернуть стандартные шаблоны» created copies on every tap; the recurring-task form could be wiped by a background redraw; a long press could swallow the next tap; the offline copy could mix old and new files if a site was only half uploaded (the service worker now fetches every file as `file?v=<version>` and refuses a set whose `version.js` does not match); a new list now opens right after it is created.

**Second review round (before release):** restoring the original of a converted task/event could leave **two active records** — now the pair is linked (`convertedFrom`/`convertedTo`, optional fields) and at most one of a conversion chain is active: restoring asks first, and the active one moves to «Удалённые» (restorable 30 days), so nothing is lost or doubled. Also fixed: restoring a deleted built-in template from «Удалённые» gave an empty template; a task's reminder was dropped silently when «Сделать событием» changed the time (now listed and confirmed); renaming a «Дом» item to an existing name created a second row.

**Known limits:** see `TESTING.md` §3 and `DECISIONS.md` B11. Nothing was tested on a real iPhone or in Safari/WebKit.

## 0.4.0 — 2026-10-10 — Calendar, reviews, evening overview, waiting, templates, recurring tasks, quick entry

One integrated release. **Your existing data is kept as it is:** the upgrade only adds empty fields and new empty collections; before it writes anything, the exact old text is saved as a rollback copy («перед обновлением формата данных») and a check confirms that every record survived (otherwise the app stays read-only and changes nothing). Same address, same storage keys, same language/appearance/day settings.

**New**
- **Calendar tab:** Monday-first month grid, previous/next month, month and year picker, optional 12-month year view. Tap a date to see its events, tasks, week tasks, deadlines and repeats, and to add a task or an event to that date. Real calendar dates; your planning day only decides what «today» is.
- **Morning and evening reviews** of unfinished day and week tasks: tomorrow, another date, this week, no date, keep, done. Nothing moves without a tap; deadlines never change. Decisions are remembered (`review`), so the same question is not asked twice; tasks kept in the evening are listed quietly next morning; unfinished tasks always stay visible under «Уже разобрано».
- **«Вечер» / Evening overview:** opens by hand at any time, and once per planning day when the time you set has passed (while the app is open — there are no background notifications). Review of unfinished tasks plus tomorrow's events, tasks, deadlines, follow-ups and repeats with quick add/move.
- **Waiting for others** at the very bottom of «Сегодня»: optional «from whom» and follow-up date; a reminder card on the follow-up day («проверить через 3 дня», «Нужно действие» → task, «Решено»). Not tasks, never overdue.
- **List templates:** built-in «Супермаркет» and «Чемодан» (Supermarket, Suitcase Packing), editable, with categories; your own templates; «Новый список из шаблона» (all unticked, template unchanged); «Сохранить как шаблон». List items can be edited and deleted.
- **Recurring tasks** (Tasks tab): daily/weekly/monthly/yearly, every N, counted from completion or on a fixed rhythm; history; pause; edit; no duplicates. The app never decides something was missed because it was not opened: past occurrences wait in «Повторы без подтверждения» for «Сделано», «Сделано в тот день», «Пропустить», «Сегодня».
- **Quick entry:** a title is enough; one line per task; Russian and English dates (today/tomorrow, weekdays, «до пятницы / by Friday» as a deadline, «15 октября / Oct 15», `15.10`, «через 3 дня / in 3 days», «на этой неделе»). A typed clock time asks «Задача или Событие?». Quantities like `1.5 л` or `2/3 cup` are not read as dates.
- **Editing** of tasks, events, waiting items and series (✎): title, day/week/no date, time, deadline. Moving a plan never changes the deadline.

**Data format:** schema 4 — collections `series`, `waiting`, `templates`; task fields `review`, `seriesId`, `occurrenceDate`, `skipped`, `doneDay`; optional list `categories` / item `category`. Upgrades from the prototype and from 0.2.0–0.3.0 are automatic. Daily copies (1 per day, latest 5) and rollback copies work as in 0.3.0 and cover the new collections.

**Fixed during development (found by the tests and an independent review):** a morning decision no longer silences the evening question; re-completing a recurring task after an undo no longer skips a date; a skip counts the next date from today; switching a series from «by completion» to «fixed» or restoring a deleted series does not create a flood of past occurrences; «as text» with a week plan no longer rejects the task; `confirmOccurrence` refuses non-recurring tasks; editing quick-entry text while the Task/Event question is open can no longer remove the wrong line; past calendar days no longer show repeats that were never created; restoring a deleted recurring occurrence can no longer leave two open ones.

**Not in this release:** repeating events driven by the same engine, end dates and «2nd Tuesday» rules, Quarterly Cleanup, notifications. See `ROADMAP.md`.

**Tests:** see `TESTING.md`.

## 0.3.0 — 2026-10-09 — Language, personal planning day, data preservation and privacy

**New: interface language**
- Russian or English, chosen by hand on the first-launch screen and in «Настройки» → «Язык». Russian is the default; the device language is never detected. Saved on this device only (`organizer:language`) and applied before the page is drawn.
- Every interface text, plural form, weekday and month name is in `i18n.js`. Messages saved by the app (notices, reasons) are stored as keys, so they switch language too. Texts you typed are never translated.

**New: personal planning day**
- First-launch screen: language, usual wake-up time, bedtime, and «День заканчивается в» (your bedtime is suggested). «Пропустить» keeps the day ending at 00:00, exactly as before. Existing users see it once after the update.
- «Сегодня», the morning review, overdue detection and «на сегодня» in quick add follow your planning day: with the day ending at 03:00, Saturday 01:30 is still Friday, and Friday's tasks become overdue only at 03:00. A day ending at 23:00 already shows Saturday at 23:30.
- Real dates never change: event times, deadlines and timestamps stay on the calendar. Events after midnight appear in the planning day's schedule with their real date; «По календарю: …» is shown when the dates differ.
- «Завершить день»: move to the next day early (after a confirmation); «Вернуть» undoes it. Stored on this device only; changes no data.
- «Настройки» → «Мой день» to change the times at any time.
- Daylight-saving nights: the day changes exactly once and never goes back.

**Data preservation (owner's release rules R1–R12)**
- Two kinds of automatic copies: **daily** (one per day, latest 5) and **rollback** copies before every data-format upgrade, import and restore (latest 5). The newest pre-upgrade copy keeps the exact original text and is never rotated out by imports or restores. Copies made by 0.2.x are all kept (import/restore copies move to the rollback list).
- **Guarded upgrade:** before old data is rewritten, the app checks that every record survived (same id, title and done state; quarantine kept) and saves the exact original text. If either fails, or the upgrade code fails, nothing is written: the app opens read-only, shows what it could read, and offers «Скачать исходные данные» (and «Продолжить обновление без копии» when only space was missing).
- A message tells you when your data was moved to the new format, and where the previous copy is.
- A backup or copy made before 0.3.0 keeps your current day settings instead of asking the first-launch questions again.

**Privacy (owner's requirements, see `SECURITY.md`)**
- Each organizer has a random id (`dataId`, not personal). A backup from **another organizer** that would replace your data shows a warning and needs a second confirmation; your data is kept as a rollback copy first.
- Hardening: odd values in an imported file (e.g. `constructor`, `__proto__`, objects where text is expected) can no longer break a screen; backup-file headers are read as plain text only.
- «Данные → О приложении» states that data stays in this browser on this device, and shows the address it belongs to.
- New `SECURITY.md`: guarantees, limitations, tests. README: publish the app on its own address (origin) before sharing it.

**Fixed**
- At midnight, a screen whose planning day did not change was not redrawn, so the calendar-date hint and event labels could be a day behind until the next action.

**Data format:** schema 3 — `settings.day = { wake, bed, cutoff, setupDone }` and `dataId`. Upgrades from the prototype (1) and from 0.2.0–0.2.2 (2) are automatic and keep every record. New keys: `organizer:language`, `organizer:rollback`.

**Tests:** see `TESTING.md` — unit tests in three time zones, click-through in both languages and both themes, a two-browser privacy test, and real-update upgrade tests from 0.2.0, 0.2.1 and 0.2.2.

## 0.2.2 — 2026-10-09 — Appearance: light, dark, system

**New**
- «Настройки» screen (button in the header) with three appearance modes: «Светлое» (soft warm off-white), «Тёмное» (muted dark colours) and «Как в системе» (follows the iPhone's light/dark setting live). Default: «Как в системе».
- The choice is saved on this device under its own key and applied before the page is drawn, so there is no flash of the wrong theme on start.
- All colours are now theme tokens; date and time pickers, selects and checkboxes follow the theme. Every text/background pair has a contrast ratio of at least 4.5:1 in both themes.
- The light theme no longer uses bright white anywhere.

**Fixed (found while testing this update; existed since 0.2.0)**
- A redraw the user did not cause, such as the offline cache becoming ready shortly after start, could interrupt typing. The field lost focus (on iPhone the keyboard would close), and text typed in forms other than quick add was lost. Focus, text and cursor position are now kept. Such background redraws also happen less often: only when something visible changed.

**Unchanged**
- No change to app functions, the data document, backups or automatic copies. Switching the theme writes only `organizer:appearance`.

**Documentation**
- `DECISIONS.md`: new section B3, Quarterly Cleanup («Уборка»), recorded as a future feature after Phase 3.

**Tests:** 8 new unit tests (73 total) and 22 new click-through checks (93 total). They include a contrast audit of every screen in every mode, and a check that a background redraw does not interrupt typing (this check fails on the previous version).

## 0.2.1 — 2026-10-09 — Phase 0 correction: failed saves during import and restore

Found in review: `applyImport()` and `restoreSnapshot()` reported success without checking that the new data was saved.

**Fixed**
- **Import and restore are now all-or-nothing.** Success is reported only after the new data is confirmed saved. If saving fails, the previous data stays on screen and in storage, the error is shown, and the import preview stays so it can be retried.
- **Automatic copies are identified by a unique id** instead of their timestamp. Two copies made in the same millisecond could be confused, so restore could pick the wrong one.
- **Restoring the oldest copy** no longer pushes that same copy out of the 10-copy list (which mattered when the save then failed).
- **Out-of-space handling:** old automatic copies trimmed to make room are put back if the main save still fails.
- **Half-finished writes:** if a write cannot be confirmed by reading it back, the previous saved text is written back.
- **Damaged-data rescue** no longer drops older entries (was limited to 5) and keeps an unreadable rescue area instead of overwriting it.
- **Unreadable automatic-copies area** is never overwritten unless its text was first moved to rescue.
- **Prototype data migration** no longer says «Перенесены» when the save failed (the old data was always safe and the migration simply repeats).
- **Another window saving** no longer discards this window's unsaved changes.
- The import error message is no longer hidden when the preview is still shown.

**Tests:** 12 new unit tests (65 total) and 9 new click-through checks (71 total).

## 0.2.0 — 2026-10-09 — Phase 0: foundation and data safety

**Restructure**
- The single-file prototype is split into small plain-JavaScript modules (see `DECISIONS.md`, section C). No framework, no build step, no dependencies.
- All clicks, changes and forms go through one router in `app.js` (`data-action` / `data-form`); no inline handlers.

**Fixed**
- Creating an **event**, a **project** or a **list** did nothing (the inline handler called `id()`, which the browser resolved to the form's own `id` property). Fixed by removing inline handlers.
- One malformed record (e.g. an imported event without a time) made the whole app blank, permanently. Bad records now go to a quarantine; everything else loads, and screens are drawn defensively.
- Unreadable saved data was silently replaced by an empty organizer. Its raw text is now kept in a rescue area and the newest automatic copy is loaded.
- Import replaced everything after a shallow check. Import now validates every record, shows a preview, and takes an automatic copy first.
- Save failures were invisible. They now show a red banner with «Повторить» and «Сохранить копию».
- Imported file content could reach click handlers unescaped. Ids are validated and every value is escaped; a Content-Security-Policy blocks inline scripts.
- "Today" was only recomputed on redraw. It now updates after midnight and when the app returns to the foreground.
- Dates no longer depend on the browser's Canadian locale format.
- Text typed in the quick-add box is no longer lost when you tick a task.

**New**
- Versioned data store (schema 2) with automatic upgrade from the prototype format (`arina-organizer-v1`, left untouched).
- Timestamps on every record (`createdAt`, `updatedAt`, `completedAt`, `deletedAt`).
- Soft delete with a restore list (30 days).
- Automatic copies: daily and before import/restore (max 10), restorable and downloadable.
- Backup via the iPhone share sheet, download fallback, and copy-as-text fallback; backup reminder after 7 days.
- Import from file or pasted text, with preview.
- «Данные» tab: save status, copies, deleted items, quarantine, rescued data, storage status.
- Installable app: manifest, icons, offline cache, «Доступна новая версия · Обновить» banner.
- Requests persistent storage from the browser.
- Data model prepared for task time/reminder, deadlines, project links, repeating events, event alerts and the Evening Preview.
- Automated tests (`tests.html`) and a manual checklist (`TESTING.md`).

**Unchanged on purpose (Phase 1 and later)**
- Morning review still covers only past **day** tasks; quick add still defaults to «Без даты»; no editing, no «Завтра» button, no date recognition; calendar is still a plain list. See `DECISIONS.md`.

## 0.1.0 — prototype (single `organizer.html`, written with ChatGPT)
