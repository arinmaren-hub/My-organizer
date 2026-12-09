// App entry point: loads the store, draws the current screen, and routes every
// click / change / form submit to a named handler. There are no inline event
// handler attributes in the HTML: elements carry data-action / data-form instead.
//
// 0.5.0 shell: a compact header (date + «···»), four tabs at the bottom, a floating «＋», and
// bottom sheets (view-sheets.js) for everything that is not "reading and ticking".

import { APP_VERSION } from './version.js';
import { createLocalStorageAdapter, KEYS } from './storage.js';
import { createStore } from './store.js';
import { hasContent } from './schema.js';
import { eveningPreviewDue } from './selectors.js';
import { uiState } from './components.js';
import { renderEvening } from './view-evening.js';
import { shiftMonth } from './calendar.js';
import { dateKey, daysBetween, addDays, isoWeekday } from './dates.js';
import { t, msg, m, setLang, getLang, readLanguage, saveLanguage, LANGS, formatDay, dayLong, weekdayLong } from './i18n.js';
import { esc } from './util.js';
import { buildBackupText, backupFileName } from './backup.js';
import * as A from './actions.js';
import { renderToday } from './view-today.js';
import { renderCalendar } from './view-calendar.js';
import { renderTasks, ruleText } from './view-tasks.js';
import { renderProjects } from './view-projects.js';
import { renderLists, listsRoute } from './view-lists.js';
import { renderGoals, goalsRoute } from './view-goals.js';
import { renderData, renderAbout } from './view-data.js';
import { renderSettings } from './view-settings.js';
import { renderOnboarding } from './view-onboarding.js';
import { renderSheet, quickDayOf } from './view-sheets.js';
import { searchResultsHtml } from './view-search.js';
import { renderCleanup, backupSaved } from './view-cleanup.js';
import { findCleanup, readState as readCleanupState, reminderDue, POSTPONE_DAYS } from './cleanup.js';
import { ICONS } from './icons.js';
import { dayWindow, suggestCutoff } from './planday.js';
import { MODES, readAppearance, saveAppearance, applyAppearance } from './appearance.js';

const TABS = ['today', 'calendar', 'tasks', 'lists', 'goals']; // «Цели» added in 0.7.0 at the owner's request
const SUBS = ['evening', 'settings', 'data', 'about', 'projects']; // screens reached from «···», with a back button
const VIEWS = { cleanup: renderCleanup, evening: renderEvening, today: renderToday, calendar: renderCalendar, tasks: renderTasks, projects: renderProjects, lists: renderLists, goals: renderGoals, data: renderData, settings: renderSettings, about: renderAbout };

const storage = createLocalStorageAdapter();
setLang(readLanguage(storage)); // chosen by hand; Russian by default; never detected
const store = createStore({ storage });
store.load();
ensureCleanupBaseline(); // first day this version runs on this device: the 90 days of the reminder count from here

const ui = {
  tab: 'today',
  prev: 'today',        // the tab a «···» screen returns to
  list: null,           // route inside «Списки» (view-lists.js)
  goal: null,           // route inside «Цели»: null = the index, or the id of the open goal (view-goals.js)
  sheet: null,          // the open bottom sheet: { type, ... } (view-sheets.js)
  quick: { text: '', ask: null, mode: 'base', date: null }, // fast-entry draft survives redraws; ask = a line waiting for «задача или событие?»;
                                                  // tomorrow (0.8.0) = «Завтра» chosen for lines that name no day
  quickDate: '',        // the day fast entry writes to (planning day on Today/Tasks, selected date in Calendar)
  tplEdit: null,
  cal: { mode: 'month', y: new Date().getFullYear(), m: new Date().getMonth() + 1, sel: dateKey(new Date()), picker: false },
  cleanup: null,        // the cleanup screen: { openedAt, mode: 'home'|'review', sel: Set of entry keys }
  eveningShown: null,
  importPreview: null,
  importError: '',
  showJson: false,
  updateReady: false,
  updating: false,
  swReg: null,
  swState: null, // a message ({ key }) shown on «Данные»
  storageInfo: null,
  standalone: (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true,
  today: null,          // the PLANNING day (planday.js), set on every redraw
  onb: { wake: '', bed: '', cutoff: '', cutoffTouched: false }, // first-launch draft
  refocus: null,
  appearance: readAppearance(storage) // 'system' | 'light' | 'dark' (already applied by boot.js)
};
applyAppearance(ui.appearance);

const $ = sel => document.querySelector(sel);
const val = (form, name) => { const el = form.elements.namedItem(name); return el ? el.value : ''; };
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// ---------- drawing ----------

function backupNote() {
  if (!hasContent(store.doc)) return '';
  const last = store.lastBackupAt();
  if (!last) return t('backup.none');
  const days = daysBetween(dateKey(new Date(last)), dateKey(new Date()));
  return days >= 7 ? t('backup.daysAgo', { days }) : '';
}

function bannersHtml() {
  const st = store.status;
  let h = '';
  if (st.readOnly) {
    h += `<div class="banner error"><b>${esc(t('banner.readOnly'))}</b> ${esc(msg(st.readOnlyReason))}</div>`;
  }
  if (st.saveError) {
    h += `<div class="banner error"><b>${esc(t('banner.saveFailed'))}</b> ${esc(msg(st.saveError))}. ${esc(t('banner.saveFailedTail'))}
      <div class="line"><button type="button" data-action="save.retry">${esc(t('btn.retry'))}</button><button type="button" data-action="backup.export">${esc(t('btn.saveBackup'))}</button></div></div>`;
  }
  if (ui.updateReady) {
    h += `<div class="banner info line"><span class="grow">${esc(t('banner.update'))}</span><button type="button" data-action="update.apply">${esc(t('btn.update'))}</button></div>`;
  }
  if (isIOS && !ui.standalone && !ui.hideSafariHint) {
    h += `<div class="banner warn line"><span class="grow">${esc(t('banner.safari'))}</span><button type="button" class="icon" data-action="safari.hide" aria-label="${esc(t('btn.hide'))}">×</button></div>`;
  }
  for (const n of st.notices) {
    h += `<div class="banner ${n.level} line"><span class="grow">${esc(msg(n))}</span><button type="button" class="icon" data-action="notice.dismiss" data-id="${esc(n.id)}" aria-label="${esc(t('btn.hide'))}">×</button></div>`;
  }
  return h;
}

// A redraw that the user did not cause (offline cache ready, another window,
// midnight) must not interrupt typing: remember the focused field, its text and
// cursor, and put them back after the redraw. Not done while a form is being
// submitted, so a submitted field is still cleared normally.
function captureTyping() {
  const el = document.activeElement;
  if (ui.inSubmit || !el || !el.closest || !el.closest('#main, #sheet-root') || !el.matches('input, textarea, select') || !el.name || el.type === 'file') return null;
  const f = el.form;
  if (!f || !f.dataset.form) return null;
  let sel = `form[data-form="${CSS.escape(f.dataset.form)}"]`;
  for (const k of ['project', 'list', 'id', 'item', 'coll', 'event', 'name', 'goal']) {
    if (f.dataset[k]) sel += `[data-${k}="${CSS.escape(f.dataset[k])}"]`;
  }
  let start = null, end = null;
  try { start = el.selectionStart; end = el.selectionEnd; } catch { /* not a text field */ }
  return { sel, name: el.name, value: el.value, start, end };
}

function restoreTyping(t) {
  if (!t) return;
  const f = document.querySelector(t.sel);
  const el = f && f.elements.namedItem(t.name);
  if (!el || typeof el.focus !== 'function') return;
  if (el.value !== t.value) el.value = t.value;
  if (document.activeElement !== el) el.focus();
  try { if (t.start != null && document.activeElement === el) el.setSelectionRange(t.start, t.end); } catch { /* not a text field */ }
}

// First-launch questions are shown until answered or skipped (never in read-only mode).
const needsOnboarding = () => !store.doc.settings.day.setupDone && !store.status.readOnly;

// What the page header shows: Today = weekday + planning date; other screens = their name.
function headerInfo(onboarding, lr, gr) {
  if (onboarding) return { title: t('app.title'), sub: '', back: null, more: null };
  const more = { action: 'menu.app', label: t('aria.appMenu') };
  if (ui.tab === 'today') {
    const sub = [dayLong(ui.today)];
    if (ui.calendarToday !== ui.today) sub.push(t('day.calendarNow', { day: { $day: ui.calendarToday } }));
    return { title: weekdayLong(isoWeekday(ui.today) - 1), sub: sub.join(' · '), back: null, more };
  }
  if (ui.tab === 'calendar' || ui.tab === 'tasks') return { title: t('tab.' + ui.tab), sub: '', back: null, more };
  if (ui.tab === 'lists') {
    const back = lr.back ? { label: lr.route && lr.route.startsWith('t:') ? t('lists.templates') : t('tab.lists') } : null;
    return { title: lr.title, sub: lr.sub || '', back, more: lr.route === null ? more : lr.more ? { action: lr.more, label: t('aria.menu') } : null };
  }
  if (ui.tab === 'goals') {
    if (!gr || !gr.route) return { title: t('tab.goals'), sub: '', back: null, more };
    return { title: gr.title, sub: gr.sub || '', back: { label: t('tab.goals') }, more: { action: gr.more, label: t('aria.menu') } };
  }
  const names = { cleanup: t('cleanup.title'), evening: t('menu.evening'), settings: t('tab.settings'), data: t('menu.data'), about: t('menu.about'), projects: t('tab.projects') };
  return { title: names[ui.tab] || '', sub: '', back: { label: t('tab.' + ui.prev) }, more: null };
}

// The floating «＋»: what it does depends on the screen.
function fabInfo(lr, onboarding, gr) {
  if (onboarding || store.status.readOnly) return null;
  if (ui.tab === 'goals' && gr) return { label: t(gr.fab === 'newgoal' ? 'goals.new' : 'goals.addSteps') };
  if (ui.tab === 'today' || ui.tab === 'tasks' || ui.tab === 'calendar') return { label: t('fab.add') };
  if (ui.tab === 'lists' && lr && lr.fab) return { label: t(lr.fab === 'newlist' ? 'lists.new' : lr.fab === 'newtpl' ? 'lists.newTemplate' : 'lists.addItem') };
  return null;
}

// After a search result is tapped: the exact record is marked for a moment (nothing is stored).
function applyHighlight() {
  const h = ui.highlight;
  if (!h) return;
  if (Date.now() > h.until) { ui.highlight = null; return; }
  const el = [...document.querySelectorAll('#main [data-id]')].find(x => x.dataset.id === h.id && x.classList.contains('row'));
  if (!el) return;
  el.classList.add('hl');
  if (!h.shown) { h.shown = true; try { el.scrollIntoView({ block: 'center' }); } catch { /* old browser */ } setTimeout(() => { if (ui.highlight === h) { ui.highlight = null; document.querySelectorAll('#main .hl').forEach(x => x.classList.remove('hl')); } }, HIGHLIGHT_MS); }
}
const HIGHLIGHT_MS = 2600;

let lastSheetHtml = '';
const autoDismissed = new Set();

function makeCtx() {
  if (ui.tab === 'cleanup' && !ui.cleanup) ui.cleanup = freshCleanup();
  return {
    nowIso: new Date().toISOString(),
    cleanupDue: ui.tab === 'today' && !store.status.readOnly && !needsOnboarding() && reminderDue(readCleanupState(store.device()), store.naturalToday()),
    today: ui.today,
    calendarToday: ui.calendarToday,
    natural: store.naturalToday(),
    cutoff: store.doc.settings.day.cutoff,
    finishedEarly: store.dayFinishedEarly(),
    onb: ui.onb,
    quick: ui.quick,
    backupNote: backupNote(),
    store, ui,
    appearance: ui.appearance,
    language: getLang(),
    address: location.origin + location.pathname.replace(/[^/]*$/, ''),
    backupText: () => buildBackupText(store.doc, new Date().toISOString())
  };
}

function render() {
  const typing = captureTyping();
  ui.today = store.planningToday();
  ui.calendarToday = dateKey(new Date());
  uiState.today = ui.today;
  applyLanguageToPage();
  const onboarding = needsOnboarding();
  let lr = null;
  if (ui.tab === 'lists') {
    lr = listsRoute(store.doc, ui.list);
    if (!lr) { ui.list = null; lr = listsRoute(store.doc, null); } else ui.list = lr.route;
  }
  let gr = null;
  if (ui.tab === 'goals') {
    gr = goalsRoute(store.doc, ui.goal);
    if (!gr) { ui.goal = null; gr = goalsRoute(store.doc, null); }
  }
  const head = headerInfo(onboarding, lr, gr);
  $('#app-title').textContent = head.title;
  $('#subtitle').textContent = head.sub;
  $('#subtitle').hidden = !head.sub;
  const back = $('#back-btn');
  back.hidden = !head.back;
  if (head.back) back.innerHTML = `${ICONS.back}<span>${esc(head.back.label)}</span>`;
  back.setAttribute('aria-label', t('btn.back'));
  const more = $('#more-btn');
  more.hidden = !head.more;
  if (head.more) { more.dataset.action = head.more.action; more.setAttribute('aria-label', head.more.label); more.innerHTML = head.more.action === 'menu.app' ? ICONS.gear : ICONS.more; }
  const sb = $('#search-btn');
  sb.hidden = onboarding || !(ui.tab === 'tasks' || (ui.tab === 'goals' && gr && !gr.route) || (ui.tab === 'lists' && lr && lr.coll === 'lists'));
  sb.setAttribute('aria-label', t('search.title'));
  sb.innerHTML = ICONS.search;
  $('#nav').hidden = onboarding;
  document.body.classList.toggle('no-nav', onboarding);
  const curTab = TABS.includes(ui.tab) ? ui.tab : ui.prev;
  $('#nav').innerHTML = TABS.map(k =>
    `<button type="button" class="${curTab === k ? 'active' : ''}" data-action="tab" data-tab="${k}"${curTab === k && TABS.includes(ui.tab) ? ' aria-current="page"' : ''}>${ICONS[k]}<span>${esc(t('tab.' + k))}</span></button>`).join('');
  const fab = fabInfo(lr, onboarding, gr);
  const fabEl = $('#fab');
  fabEl.hidden = !fab;
  if (fab) { fabEl.setAttribute('aria-label', fab.label); fabEl.innerHTML = ICONS.plus; }
  $('#banners').innerHTML = bannersHtml();
  const ctx = makeCtx();
  let html;
  try {
    const view = onboarding ? renderOnboarding : VIEWS[ui.tab];
    html = view(store.doc, ctx);
  } catch (e) {
    console.error(e);
    html = `<section class="card"><h2>${esc(t('render.errorTitle'))}</h2><p class="bad">${esc(e && e.message)}</p>
      <p>${esc(t('render.errorText'))}</p>
      <button type="button" data-action="backup.export">${esc(t('btn.saveBackup'))}</button></section>`;
  }
  $('#main').innerHTML = html;
  // The sheet is drawn separately and only rebuilt when its content changed, so an open keyboard stays open.
  let sh = '';
  if (ui.sheet && !onboarding) {
    try { sh = renderSheet(store.doc, ctx); } catch (e) { console.error(e); sh = ''; }
    if (!sh) ui.sheet = null; // the record it was about is gone
  }
  if (sh !== lastSheetHtml) { $('#sheet-root').innerHTML = sh; lastSheetHtml = sh; }
  document.body.classList.toggle('sheet-open', !!sh);
  restoreTyping(typing);
  growTitles();
  applyHighlight();
  syncUndo();
  if (ui.refocus) {
    const f = document.querySelector(ui.refocus);
    const input = f && f.querySelector('input[name="title"], textarea[name="title"], textarea[name="text"]');
    if (input) input.focus();
    ui.refocus = null;
  }
  // Short confirmations fade by themselves (errors and warnings stay until dismissed).
  for (const n of store.status.notices) {
    if (n.level === 'info' && !autoDismissed.has(n.id)) {
      autoDismissed.add(n.id);
      setTimeout(() => store.dismissNotice(n.id), 5000);
    }
  }
}

store.subscribe(render);

// ---------- files: backup export and downloads ----------

// Share sheet first (on iPhone: "Save to Files"), then a normal download.
async function saveTextFile(text, name) {
  const type = 'application/json';
  let file = null;
  try { file = new File([text], name, { type }); } catch { file = null; }
  if (file && navigator.canShare && navigator.share) {
    let can = false;
    try { can = navigator.canShare({ files: [file] }); } catch { can = false; }
    if (can) {
      try { await navigator.share({ files: [file], title: name }); return 'shared'; } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
      }
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'downloaded';
}

async function exportBackup() {
  const now = new Date();
  const result = await saveTextFile(buildBackupText(store.doc, now.toISOString()), backupFileName(now));
  if (result !== 'cancelled') store.markBackupDone();
}

async function copyBackupText() {
  const text = buildBackupText(store.doc, new Date().toISOString());
  try {
    await navigator.clipboard.writeText(text);
    store.notify('info', 'notice.copied');
    store.markBackupDone();
  } catch {
    const ta = document.querySelector('textarea.json');
    if (ta) { ta.focus(); ta.select(); }
    store.notify('warn', 'notice.copyFailed');
  }
}

const stampName = at => String(at).replace(/[:.]/g, '-');

// ---------- import / restore ----------

function previewImportText(text) {
  const p = store.previewImport(text);
  ui.importPreview = p.ok ? p : null;
  ui.importError = p.ok ? '' : p.error;
  render();
}

async function importFile(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  let text;
  try { text = await file.text(); } catch (e) { ui.importError = m('imp.readFailed', { msg: e.message }); render(); return; }
  previewImportText(text);
}

// Every import is confirmed; a backup from a different organizer that would
// replace existing data is confirmed a second time (SECURITY.md).
function applyImport() {
  const preview = ui.importPreview;
  if (!preview) return;
  const opts = {};
  const how = { title: t('ask.importTitle'), ok: t('ask.continue') };
  // each answer runs the import again with what has been confirmed so far
  const step = () => {
    const res = store.applyImport(preview, opts);
    if (res.needForeignConfirm) return ask(t('confirm.importForeign'), () => { opts.foreignConfirmed = true; step(); }, how);
    if (res.needDropConfirm) return ask(t('confirm.dropRollback', { at: { $stamp: res.dropAt } }), () => { opts.dropConfirmed = true; step(); }, how);
    if (res.needForce) return ask(t('confirm.importForce'), () => { opts.force = true; step(); }, how);
    if (res.ok) { ui.importPreview = null; ui.importError = ''; }
    else if (res.error) ui.importError = res.error;
    render();
  };
  ask(t('confirm.import'), step, how);
}

function restoreSnapshot(id) {
  const opts = {};
  const how = { title: t('ask.restoreTitle'), ok: t('ask.continue') };
  const step = () => {
    const res = store.restoreSnapshot(id, opts);
    if (res.needDropConfirm) return ask(t('confirm.dropRollback', { at: { $stamp: res.dropAt } }), () => { opts.dropConfirmed = true; step(); }, how);
    if (res.needForce) return ask(t('confirm.restoreForce'), () => { opts.force = true; step(); }, how);
    if (!res.ok && res.error && !res.noticed) store.notify('error', 'notice.restoreFailedShort', { reason: res.error });
  };
  ask(t('confirm.restore'), step, how);
}

// ---------- questions in the app's own sheet (0.9.3) ----------
// The browser's confirm() window is drawn by the phone, and iOS does not always show it: an app opened
// from the Home Screen or inside another app's browser can get «Cancel» back without any window
// (the owner's report: «Завершить день» did nothing). So every question is a sheet of the app.
// «Отмена», ✕ and the dimmed area go back to the sheet the question came from, with what was typed there.
// `run` gets the answer «yes»; returning false means nothing happened, and the earlier sheet comes back.
let askRun = null;
function ask(text, run, { title = '', ok = t('ask.continue'), danger = false, keep = false } = {}) {
  const back = ui.sheet && ui.sheet.type !== 'confirm' ? ui.sheet : null;
  askRun = run;
  ui.sheet = { type: 'confirm', text, title, ok, danger, keep, back, typed: back ? sheetValues() : null };
  render();
  return true;
}
function askBack(s) {
  ui.sheet = s.back;
  render();
  if (s.back) applySheetValues(s.typed);
}
function askAnswer(yes) {
  const s = ui.sheet;
  if (!s || s.type !== 'confirm') return;
  const fn = askRun;
  askRun = null;
  if (!yes || !fn) { askBack(s); return; }
  ui.sheet = null;
  let r;
  try { r = fn(); } catch (e) { if (!ui.sheet && s.back) askBack(s); throw e; }
  if (!ui.sheet && s.back && (r === false || s.keep)) askBack(s);
  else render();
}

const askDelete = run => ask(t('ask.deleteText'), run, { title: t('ask.deleteTitle'), ok: t('btn.delete'), danger: true });
// items inside a list, template, inventory or event preparation are not shown under «Удалённые»: say so honestly
const askDeleteItem = run => ask(t('ask.deleteItemText'), run, { title: t('ask.deleteItemTitle'), ok: t('ask.remove'), danger: true });

// ---------- appearance ----------

// Changes only the look. Never touches the data document or automatic copies.
function setAppearance(mode) {
  if (!MODES.includes(mode)) return;
  applyAppearance(mode);
  ui.appearance = mode;
  if (!saveAppearance(storage, mode)) {
    store.notify('warn', 'notice.appearanceNotSaved');
  }
  render();
}

// ---------- interface language ----------

// Header, page title and <html lang> follow the chosen language.
function applyLanguageToPage() {
  document.documentElement.lang = getLang();
  document.title = t('app.title');
  const nav = document.getElementById('nav');
  if (nav) nav.setAttribute('aria-label', t('aria.nav'));
  const appTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (appTitle) appTitle.setAttribute('content', t('app.short'));
}

// Changes only the interface text. Never touches the data document.
function setLanguage(code) {
  if (!LANGS.includes(code)) return;
  setLang(code);
  if (!saveLanguage(storage, code)) store.notify('warn', 'notice.languageNotSaved');
  render();
}

// ---------- personal planning day ----------

// `after` (0.10.1): what to do once the day is finished (from «Вечер»: go to «Сегодня», now the next day).
function finishDay(after = null) {
  const day = store.naturalToday();
  const until = dayWindow(day, store.doc.settings.day.cutoff).end;
  ask(t('confirm.finishDay', { day: { $day: day }, next: { $day: addDays(day, 1) }, until: { $dt: until } }), () => {
    const res = store.finishDay();
    if (!res.ok && !res.already) store.notify('warn', 'notice.finishNotSaved');
    else if (after) after();
  }, { title: t('day.finish'), ok: t('day.finish') });
}

const timeValues = f => ({ wake: val(f, 'wake'), bed: val(f, 'bed'), cutoff: val(f, 'cutoff') });

// Onboarding: until the user edits the cutoff by hand, it follows the bedtime.
function rememberOnboardingDraft(e) {
  const f = e.target.form;
  if (!f || f.dataset.form !== 'onboarding.save' || !(e.target.name in ui.onb)) return;
  ui.onb[e.target.name] = e.target.value;
  if (e.target.name === 'cutoff') ui.onb.cutoffTouched = true;
  if (e.target.name === 'bed' && !ui.onb.cutoffTouched) {
    ui.onb.cutoff = e.target.value;
    const c = f.elements.namedItem('cutoff');
    if (c) c.value = e.target.value;
  }
}

// ---------- sheets ----------

function focusSheetField() {
  const f = document.querySelector('#sheet-root [data-focus]');
  if (f) { try { f.focus(); } catch { /* ignore */ } }
}
function openSheet(s) { ui.sheet = s; render(); focusSheetField(); }
function closeSheet() {
  if (ui.sheet && ui.sheet.type === 'confirm') { askAnswer(false); return; }
  if (ui.sheet) { ui.sheet = null; render(); }
}

// Runs an action that was started from a sheet and closes the sheet when it worked.
// `fn` returns false (or throws) when nothing happened: the sheet then stays.
// What the person has typed into the open sheet's form, so a refused save (e.g. «end before start»)
// brings the sheet back with their text instead of the stored values.
function sheetValues() {
  const form = document.querySelector('#sheet-root form');
  if (!form) return null;
  return [...form.elements].filter(el => el.name && el.type !== 'file').map(el => ({ name: el.name, type: el.type, value: el.value, checked: el.checked }));
}
function applySheetValues(saved) {
  const form = document.querySelector('#sheet-root form');
  if (!form || !saved) return;
  for (const v of saved) {
    const el = form.elements.namedItem(v.name);
    if (!el || el.length !== undefined && !el.tagName) continue;
    if (v.type === 'checkbox' || v.type === 'radio') el.checked = v.checked; else el.value = v.value;
  }
  growTitles();
}

function shut(fn) {
  const prev = ui.sheet;
  const saved = prev ? sheetValues() : null;
  ui.sheet = null;
  let r;
  try { r = fn(); } catch (e) { ui.sheet = prev; render(); applySheetValues(saved); throw e; }
  if (r === false) { ui.sheet = prev; render(); applySheetValues(saved); }
  return r;
}

const whenText = spec => (spec.kind === 'week' ? t('plan.week', { day: { $day: spec.date } }) : spec.date ? `${formatDay(spec.date)}${spec.time ? ', ' + spec.time : ''}` : t('plan.none'));

// ---------- fast entry ----------

// A day for the lines that name none: the planning day (Today, Tasks) or the selected date (Calendar);
// «Завтра» (0.8.0, only offered when that day is today) the day after; 0.10.2: a day picked in the phone's
// calendar, or none at all («Без даты»: the lines go to «Задачи» → «Без даты»).
const quickDay = () => quickDayOf(ui.quick.mode, ui.quickDate, ui.quick.date);
const quickDefaults = () => (ui.quick.mode === 'none' ? { kind: 'none', date: null } : { kind: 'day', date: quickDay() });

function openQuick(date) {
  ui.quickDate = date;
  ui.quick.ask = null;
  // every time it starts on «Сегодня» (owner's choice); 0.10.2: or without a date, if this device says so in ⚙
  ui.quick.mode = date === ui.today && store.device().quickStart === 'none' ? 'none' : 'base';
  ui.quick.date = null;
  openSheet({ type: 'quick', date });
}

// The day controls changed in place, so the sheet does not slide in again and the typing goes on.
function syncQuickDay(el) {
  const form = el.closest('form');
  if (!form || ui.quick.ask) { ui.quick.ask = null; render(); focusSheetField(); return; }
  for (const b of form.querySelectorAll('[data-action="quick.day"]')) {
    const on = b.dataset.v === ui.quick.mode;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  }
  const day = quickDay();
  const lab = form.querySelector('.quick-to-text');
  if (lab) lab.textContent = day ? t('quick.to', { day: { $day: day } }) : t('quick.noDate');
  const pick = form.querySelector('[data-action="quick.pick"]');
  if (pick && pick !== el) pick.value = day || ui.today;
  lastSheetHtml = renderSheet(store.doc, makeCtx());
}

// Adds every line that is ready; stops at the first line with a time and asks
// «задача или событие?». Text that was not handled stays in the box.
function quickRun() {
  if (!ui.quick.text.trim()) return;
  const r = A.splitQuick(ui.quick.text, quickDefaults(), ui.today);
  if (r.specs.length) {
    if (!A.addTaskSpecs(store, r.specs)) return; // failed: the text stays, the message is shown
    const plain = r.specs.filter(x => x.recognized && !x.repeat);
    const rep = r.specs.find(x => x.repeat);
    if (rep) repeatNotice(rep);
    else if (plain.length) {
      store.notify('info', plain.length > 1 ? 'quick.addedMany' : 'quick.added', { n: plain.length, title: plain[0].title, when: whenText(plain[0]) });
    }
  }
  ui.quick.text = r.rest;
  ui.quick.ask = r.ask;
  if (!r.rest && !r.ask) ui.sheet = null; // everything was added
  render();
  if (ui.sheet) focusSheetField();
}

// «Тренировка: каждую неделю: вт, чт, сб, до 21 дек» after a line with repeat words (0.9.0).
function repeatNotice(spec) {
  const r = spec.repeat;
  store.notify('info', 'quick.repeatAdded', { title: spec.title, rule: ruleText({ freq: r.freq, interval: r.interval, days: r.days }),
    until: r.until ? t('quick.repeatUntil', { day: { $day: r.until } }) : '' });
}

// The answer to the question about a line with a time; the rest of the text goes on.
function quickAnswer(how) {
  const spec = ui.quick.ask;
  if (!spec) return;
  let done;
  if (how === 'task') { done = A.addTaskSpecs(store, [spec]); if (done && spec.repeat) repeatNotice(spec); }
  else if (how === 'event') {
    done = A.addEventFromSpec(store, spec);
    if (done) { if (spec.repeat) repeatNotice(spec); else store.notify('info', 'quick.eventAdded', { title: spec.title, when: whenText(spec) }); }
  } else {
    done = A.addTaskSpecs(store, [{ title: spec.raw, ...quickDefaults(), time: null, deadline: null }]);
  }
  if (!done) return;
  ui.quick.text = ui.quick.text.split('\n').slice(1).join('\n');
  ui.quick.ask = null;
  if (!ui.quick.text.trim()) { ui.quick.text = ''; ui.sheet = null; render(); return; }
  quickRun();
}

// ---------- evening overview ----------

function goTo(tab) {
  if (TABS.includes(ui.tab)) ui.prev = ui.tab;
  ui.tab = tab;
  ui.sheet = null;
}

function openEvening(auto) {
  goTo('evening');
  if (auto) {
    ui.eveningShown = ui.today;
    store.setDevice({ lastEveningPreviewShownFor: A.addDaysKey(ui.today, 1) });
  }
  render();
  window.scrollTo(0, 0);
}

// Offered only while the app is open, once per planning day, and never while the person is typing.
function maybeOpenEvening() {
  if (store.status.readOnly || needsOnboarding() || ui.tab === 'evening' || ui.tab === 'settings' || ui.sheet) return;
  const el = document.activeElement;
  if (el && el.matches && el.matches('input, textarea, select')) return;
  const dev = store.device();
  const due = eveningPreviewDue(store.doc.settings, new Date(), dev.lastEveningPreviewShownFor || null, store.doc.settings.day.cutoff, dev.dayFinishedThrough || null);
  if (due && ui.eveningShown !== A.addDaysKey(due, -1)) openEvening(true);
}

// ---------- housekeeping: recurring tasks, tails lose their indentation ----------

function housekeeping() {
  if (store.status.readOnly || needsOnboarding()) return;
  const r = A.syncSeries(store);
  if (r && r.capped) store.notify('warn', 'recur.capped', { n: 60 });
  A.clearTailIndents(store);
}

// ---------- event routing ----------

const ids = el => String(el.dataset.ids || '').split(',').filter(Boolean);
const goBack = () => {
  if (SUBS.includes(ui.tab)) { ui.tab = ui.prev || 'today'; }
  else if (ui.tab === 'lists') ui.list = ui.list && ui.list.startsWith('t:') ? 'templates' : null;
  else if (ui.tab === 'goals') ui.goal = null;
  ui.sheet = null;
  render();
  window.scrollTo(0, 0);
};
const listRoute = () => {
  const r = listsRoute(store.doc, ui.list);
  return r && r.c ? r : null;
};

// ---------- Quarterly cleanup (0.6.0) ----------
// State of the reminder lives on this device only (store.device().cleanup). Nothing is ever removed
// automatically: the reminder only offers; removal needs a saved backup and an explicit confirmation.
// A backup saved up to 30 minutes BEFORE the screen was opened still counts (so «Сохранить копию» on the reminder card
// and then «Удалить все…» does not ask twice); after a removal the next one needs a new backup (grace = false).
const BACKUP_GRACE_MS = 30 * 60 * 1000;
const freshCleanup = (mode = 'home', grace = true) => ({ openedAt: new Date(Date.now() - (grace ? BACKUP_GRACE_MS : 0)).toISOString(), mode, sel: new Set() });
function saveCleanupState(patch) { store.setDevice({ cleanup: { ...readCleanupState(store.device()), ...patch } }); }
function ensureCleanupBaseline() { if (!readCleanupState(store.device()).baseline) saveCleanupState({ baseline: store.naturalToday() }); }
function cleanupFound() { return findCleanup(store.doc, store.naturalToday(), new Date().toISOString()); }
function startCleanup(mode) {
  if (!ui.cleanup) ui.cleanup = freshCleanup();
  ui.cleanup.mode = mode === 'review' ? 'review' : 'home';
  goTo('cleanup');
  if (mode === 'all') ui.sheet = { type: 'cleanconfirm', scope: 'all' };
  render(); window.scrollTo(0, 0);
}
function runCleanupNow(scope) {
  if (!ui.cleanup || !backupSaved(makeCtx())) { store.notify('error', 'cleanup.backupFirst'); return false; }
  const keys = scope === 'sel' ? new Set(ui.cleanup.sel) : null;
  const r = A.runCleanup(store, store.naturalToday(), keys);
  if (r === false) return false;
  saveCleanupState({ lastReview: store.naturalToday(), remindAt: null });
  ui.cleanup = freshCleanup('home', false); // the next removal needs a new backup
  store.notify('info', 'cleanup.done', { n: r.tasks + r.events + r.lists + r.trash });
  return true;
}

// ---------- Undo (0.6.0) ----------
// One small temporary message after checking/unchecking, moving or deleting. It lives only in memory and only
// while the record is exactly as that action left it: if anything changed it since, Undo disappears
// (a newer action of the person is never overwritten). The «Удалённые» list is not affected.
const UNDO_MS = 7000;
const undo = { entry: null, timer: null };
const snapOf = x => JSON.stringify(x); // the whole record: any later change, even within the same millisecond, ends the Undo

function clearUndo() { if (undo.timer) clearTimeout(undo.timer); undo.timer = null; undo.entry = null; syncUndo(); }
function offerUndo(key, guard, runIt) {
  if (undo.timer) clearTimeout(undo.timer);
  undo.entry = { key, guard, run: runIt };
  undo.timer = setTimeout(clearUndo, UNDO_MS);
  syncUndo();
}
function syncUndo() {
  const el = $('#undo');
  if (!el) return;
  const e = undo.entry;
  if (e && !e.guard()) { if (undo.timer) clearTimeout(undo.timer); undo.timer = null; undo.entry = null; }
  const cur = undo.entry;
  el.hidden = !cur;
  el.innerHTML = cur ? `<span class="grow">${esc(t(cur.key))}</span><button type="button" data-action="undo.run">${esc(t('undo.btn'))}</button>` : '';
}
const taskById = id => store.doc.tasks.find(x => x.id === id);
function withTaskUndo(id, key, act) {
  const x = taskById(id);
  if (!x || x.deletedAt) return act();
  const snap = { done: !!x.done, completedAt: x.completedAt ?? null, doneDay: x.doneDay ?? null, plan: JSON.parse(JSON.stringify(x.plan)), time: x.time ?? null, reminder: x.reminder ?? null, indent: x.indent };
  const r = act();
  const y = taskById(id);
  if (r === false || !y) return r;
  const sig = snapOf(y);
  offerUndo(key, () => { const z = taskById(id); return !!z && snapOf(z) === sig; }, () => A.undoTaskFields(store, id, snap));
  return r;
}
function withDeleteUndo(coll, id, key, act) {
  const r = act();
  const x = store.doc[coll].find(z => z.id === id);
  if (r === false || !x || !x.deletedAt) return r;
  const stamp = snapOf(x);
  offerUndo(key, () => { const z = store.doc[coll].find(q => q.id === id); return !!z && snapOf(z) === stamp; }, () => A.restoreDeleted(store, coll, id));
  return r;
}
function withItemDeleteUndo(coll, listId, itemId, act) {
  const find = () => { const c = store.doc[coll].find(z => z.id === listId); return c && c.items.find(q => q.id === itemId); };
  const r = act();
  const x = find();
  if (r === false || !x || !x.deletedAt) return r;
  const stamp = snapOf(x);
  offerUndo('undo.item', () => { const z = find(); return !!z && snapOf(z) === stamp; }, () => A.undoContainerItemDelete(store, coll, listId, itemId));
  return r;
}

// A task or event that belongs to a rule that still exists (0.9.0: «Удалить» then asks «только это / все следующие»).
function inLiveRule(coll, id) {
  const r = store.doc[coll].find(x => x.id === id && !x.deletedAt);
  return !!(r && r.seriesId && store.doc.series.some(s => s.id === r.seriesId && !s.deletedAt));
}

// Goals (0.7.0): ticking or removing a step can be undone the same way.
const stepById = (goalId, stepId) => { const g = store.doc.goals.find(x => x.id === goalId && !x.deletedAt); return g ? g.steps.find(x => x.id === stepId) || null : null; };
function withStepUndo(goalId, stepId, key, act) {
  const x = stepById(goalId, stepId);
  if (!x || x.deletedAt) return act();
  const snap = { done: !!x.done, doneAt: x.doneAt || null };
  const r = act();
  const y = stepById(goalId, stepId);
  if (r === false || !y) return r;
  const sig = snapOf(y);
  offerUndo(key, () => { const z = stepById(goalId, stepId); return !!z && snapOf(z) === sig; }, () => A.undoGoalStep(store, goalId, stepId, snap));
  return r;
}
function withStepDeleteUndo(goalId, stepId, act) {
  const r = act();
  const x = stepById(goalId, stepId);
  if (r === false || !x || !x.deletedAt) return r;
  const stamp = snapOf(x);
  offerUndo('undo.stepDeleted', () => { const z = stepById(goalId, stepId); return !!z && snapOf(z) === stamp; }, () => A.undoGoalStepDelete(store, goalId, stepId));
  return r;
}
function openGoal(id, stepId) {
  ui.sheet = null;
  ui.tab = 'goals';
  ui.goal = id;
  if (stepId) ui.highlight = { id: stepId, until: Date.now() + HIGHLIGHT_MS + 1500, shown: false };
  render(); if (!stepId) window.scrollTo(0, 0);
}

const CLICK = {
  tab: el => {
    const k = el.dataset.tab;
    if (ui.tab === k && k === 'lists') ui.list = null;
    if (ui.tab === k && k === 'goals') ui.goal = null;
    ui.tab = k; ui.sheet = null;
    render(); window.scrollTo(0, 0);
  },
  'undo.run': () => {
    const e = undo.entry;
    clearUndo();
    if (!e) return;
    if (!e.guard()) { store.notify('info', 'undo.stale'); return; }
    e.run();
  },
  'cleanup.start': el => startCleanup(el.dataset.mode),
  'cleanup.home': () => { if (ui.cleanup) { ui.cleanup.mode = 'home'; render(); } },
  'cleanup.review': () => { if (ui.cleanup) { ui.cleanup.mode = 'review'; render(); } },
  'cleanup.pickAll': el => {
    if (!ui.cleanup) return;
    for (const e of cleanupFound()[el.dataset.type] || []) { if (el.dataset.on) ui.cleanup.sel.add(e.key); else ui.cleanup.sel.delete(e.key); }
    render();
  },
  'cleanup.keep': el => { A.setKeep(store, el.dataset.type, el.dataset.id, true); },
  'cleanup.confirm': el => { if (ui.cleanup) openSheet({ type: 'cleanconfirm', scope: el.dataset.scope }); },
  'cleanup.postpone': () => {
    saveCleanupState({ remindAt: addDays(store.naturalToday(), POSTPONE_DAYS) });
    store.notify('info', 'cleanup.postponed');
  },
  'cleanup.keepAll': () => {
    saveCleanupState({ lastReview: store.naturalToday(), remindAt: null });
    store.notify('info', 'cleanup.keptAll');
  },
  'keep.toggle': el => shut(() => A.setKeep(store, el.dataset.coll, el.dataset.id, !!el.dataset.on)),
  'nodate.open': () => openSheet({ type: 'nodate' }),
  'search.open': () => {
    if (ui.tab === 'lists') { const r = listRoute(); if (r && r.coll === 'lists') openSheet({ type: 'search', scope: 'list', list: r.c.id, q: '' }); return; }
    openSheet({ type: 'search', q: '' });
  },
  'listsearch.go': el => openSheet({ type: 'edit', kind: 'item', coll: el.dataset.coll, list: el.dataset.list, id: el.dataset.id }),
  'search.go': el => {
    const type = el.dataset.type, id = el.dataset.id;
    if (type === 'goal') return openGoal(id);
    if (type === 'step') return openGoal(el.dataset.goal, id);
    const rec = (type === 'event' ? store.doc.events : store.doc.tasks).find(x => x.id === id && !x.deletedAt);
    if (!rec) return;
    if (type === 'task' && rec.plan.kind === 'none') { openSheet({ type: 'edit', kind: 'task', id }); return; }
    const date = type === 'event' ? rec.start.slice(0, 10) : rec.plan.date;
    ui.sheet = null;
    ui.tab = 'calendar';
    Object.assign(ui.cal, { y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)), sel: date, mode: 'month', picker: false });
    if (type === 'task' && rec.plan.kind === 'week') uiState.fold.calweek = true;
    ui.highlight = { id, until: Date.now() + HIGHLIGHT_MS + 1500, shown: false };
    render();
  },
  go: el => { goTo(el.dataset.tab); render(); window.scrollTo(0, 0); },
  back: () => goBack(),
  fab: () => {
    if (ui.tab === 'calendar') return openQuick(ui.cal.sel);
    if (ui.tab === 'goals') { const g = goalsRoute(store.doc, ui.goal); return g && g.route ? openSheet({ type: 'addsteps', id: g.route }) : openSheet({ type: 'newgoal' }); }
    if (ui.tab !== 'lists') return openQuick(ui.today);
    const r = listsRoute(store.doc, ui.list);
    if (!r || !r.fab) return;
    if (r.fab === 'additems') openSheet({ type: 'additems', coll: r.coll, list: r.c.id });
    else openSheet({ type: r.fab });
  },
  fold: el => {
    const open = el.getAttribute('aria-expanded') === 'true';
    uiState.fold[el.dataset.key] = !open;
    el.setAttribute('aria-expanded', String(!open));
    const body = el.nextElementSibling;
    if (body) body.hidden = open;
    const chev = el.querySelector('.chev');
    if (chev) chev.classList.toggle('open', !open);
  },

  // sheets and menus
  'sheet.close': () => closeSheet(),
  'confirm.ok': () => askAnswer(true),
  // task groups (0.10.0)
  'tasks.by': el => { store.setDevice({ tasksBy: el.dataset.v === 'group' ? 'group' : 'date' }); render(); },
  'group.newOpen': () => openSheet({ type: 'groupnew' }),
  'group.addOpen': el => openSheet({ type: 'groupadd', id: el.dataset.id }),
  'group.menu': el => openSheet({ type: 'groupmenu', id: el.dataset.id }),
  'group.renameOpen': () => { if (ui.sheet) { ui.sheet = { ...ui.sheet, renaming: true }; render(); focusSheetField(); } },
  'group.delete': el => {
    const id = el.dataset.id;
    const g = ((store.doc.settings.groups && store.doc.settings.groups.list) || []).find(x => x.id === id && !x.deletedAt);
    if (!g) return;
    const n = store.doc.tasks.filter(x => !x.deletedAt && x.groupId === id).length;
    ask(t('groups.deleteText', { n }), () => { if (A.deleteGroup(store, id) === false) return false; store.notify('info', 'groups.deleted'); return true; },
      { title: t('groups.deleteTitle', { name: g.title }), ok: t('btn.delete'), danger: true });
  },
  'confirm.cancel': () => askAnswer(false),
  'series.new': () => openSheet({ type: 'seriesnew' }),
  'sheet.move': el => openSheet({ type: 'move', id: el.dataset.id }),
  'sheet.rename': el => openSheet({ type: 'rename', coll: el.dataset.coll, id: el.dataset.id }),
  'sheet.cats': el => openSheet({ type: 'cats', coll: el.dataset.coll, id: el.dataset.id }),
  'menu.app': () => openSheet({ type: 'appmenu' }),
  'menu.task': el => openSheet({ type: 'taskmenu', id: el.dataset.id, part: el.dataset.part || '' }),
  'menu.event': el => openSheet({ type: 'eventmenu', id: el.dataset.id }),
  'menu.wait': el => openSheet({ type: 'waitmenu', id: el.dataset.id }),
  'menu.series': el => openSheet({ type: 'seriesmenu', id: el.dataset.id }),
  'menu.tpl': el => openSheet({ type: 'tplmenu', id: el.dataset.id }),
  'menu.list': () => { const r = listRoute(); if (r) openSheet({ type: 'listmenu', coll: r.coll, id: r.c.id }); },
  'task.open': el => openSheet({ type: 'edit', kind: 'task', id: el.dataset.id }),
  'event.open': el => openSheet({ type: 'event', id: el.dataset.id }),
  'edit.open': el => openSheet({ type: 'edit', kind: el.dataset.kind, id: el.dataset.id, coll: el.dataset.coll, list: el.dataset.list }),
  'tail.pick': el => openSheet({ type: 'pick', id: el.dataset.id, part: el.dataset.part }),
  'convert.open': el => openSheet({ type: 'convert', from: el.dataset.from, id: el.dataset.id }),
  'wait.new': () => openSheet({ type: 'waitadd' }),

  // tasks
  'task.move': el => shut(() => withTaskUndo(el.dataset.id, 'undo.moved', () => A.moveTask(store, el.dataset.id, el.dataset.kind))),
  'task.delete': el => (inLiveRule('tasks', el.dataset.id) ? openSheet({ type: 'delrepeat', coll: 'tasks', id: el.dataset.id })
    : askDelete(() => withDeleteUndo('tasks', el.dataset.id, 'undo.taskDeleted', () => A.softDelete(store, 'tasks', el.dataset.id)))),
  'task.duplicate': el => shut(() => A.duplicateTask(store, el.dataset.id)),
  'task.toWaiting': el => shut(() => A.taskToWaiting(store, el.dataset.id)),
  'event.delete': el => (inLiveRule('events', el.dataset.id) ? openSheet({ type: 'delrepeat', coll: 'events', id: el.dataset.id })
    : askDelete(() => withDeleteUndo('events', el.dataset.id, 'undo.eventDeleted', () => A.softDelete(store, 'events', el.dataset.id)))),
  // 0.9.0: deleting a repeating task or event — the choice itself is the confirmation
  'delrep.one': el => { const c = el.dataset.coll; shut(() => withDeleteUndo(c, el.dataset.id, c === 'events' ? 'undo.eventDeleted' : 'undo.taskDeleted', () => A.softDelete(store, c, el.dataset.id))); },
  'delrep.following': el => shut(() => {
    const r = A.deleteRepeatFrom(store, el.dataset.coll, el.dataset.id);
    if (r) store.notify('info', r.whole ? 'delrep.doneAll' : 'delrep.done', { n: r.n });
    return r;
  }),
  'project.delete': el => ask(t('ask.deleteText'), () => A.softDelete(store, 'projects', el.dataset.id), { title: t('ask.deleteTitle'), ok: t('btn.delete'), danger: true, keep: true }),
  'qty.step': el => A.stepQuantity(store, el.dataset.id, Number(el.dataset.delta)),
  restore: el => {
    const clash = A.restoreConflicts(store.doc, el.dataset.collection, el.dataset.id);
    const go = () => A.restoreDeleted(store, el.dataset.collection, el.dataset.id, { confirmed: clash.length > 0 });
    if (!clash.length) return go();
    ask(t('confirm.restoreConverted', { title: clash[0].title, kind: t(`kind.${clash[0].collection}`) }), go, { title: t('ask.restoreDeletedTitle'), ok: t('ask.restore') });
  },
  'notice.dismiss': el => store.dismissNotice(el.dataset.id),
  'save.retry': () => store.retrySave(),
  'backup.export': () => exportBackup(),
  'backup.toggleText': () => { ui.showJson = !ui.showJson; render(); },
  'backup.copy': () => copyBackupText(),
  'import.apply': () => applyImport(),
  'import.cancel': () => { ui.importPreview = null; ui.importError = ''; render(); },
  'snapshot.restore': el => restoreSnapshot(el.dataset.id),
  'snapshot.download': el => { const t = store.snapshotText(el.dataset.id); if (t) saveTextFile(t, `organizer-autocopy-${stampName(el.dataset.at)}.json`); },
  'rescue.download': el => { const r = store.rescueList()[Number(el.dataset.index)]; if (r) saveTextFile(String(r.raw), `organizer-damaged-${stampName(r.at)}.txt`); },
  'quarantine.download': () => saveTextFile(JSON.stringify(store.doc.quarantine, null, 2), `organizer-quarantine-${dateKey(new Date())}.json`),
  'upgrade.continue': () => ask(t('confirm.continueUpgrade'), () => store.continueUpgradeWithoutCopy(), { title: t('ask.upgradeTitle') }),
  'blocked.download': () => { if (store.status.blockedRaw) saveTextFile(store.status.blockedRaw, `organizer-raw-${dateKey(new Date())}.txt`); },
  'update.apply': () => applyUpdate(),
  'safari.hide': () => { ui.hideSafariHint = true; render(); },
  'appearance.set': el => setAppearance(el.dataset.mode),
  'language.set': el => setLanguage(el.dataset.mode),
  'day.finish': () => shut(() => finishDay()),
  'day.undoFinish': () => shut(() => store.undoFinishDay()),
  'day.suggest': el => {
    const f = el.closest('form');
    const c = f && f.elements.namedItem('cutoff');
    if (c) c.value = suggestCutoff(val(f, 'bed'));
  },
  'onboarding.skip': () => A.skipOnboarding(store),

  // quick entry
  // «Сегодня / Завтра» (0.8.0); 0.10.2: tapping the chosen one again means «без даты».
  'quick.day': el => {
    const v = el.dataset.v === 'tomorrow' ? 'tomorrow' : 'base';
    ui.quick.mode = ui.quick.mode === v ? 'none' : v;
    ui.quick.date = null;
    syncQuickDay(el);
    focusSheetField();
  },
  'quick.asTask': () => quickAnswer('task'),
  'quick.asEvent': () => quickAnswer('event'),
  'quick.asText': () => quickAnswer('text'),
  'quick.askCancel': () => { ui.quick.ask = null; render(); },

  // reviews and the evening overview
  review: el => shut(() => A.reviewTask(store, el.dataset.id, el.dataset.choice, '', el.dataset.part)),
  'review.all': el => {
    const list = ids(el);
    if (list.length) ask(t('confirm.allToTomorrow', { n: list.length }), () => A.reviewManyToTomorrow(store, list, el.dataset.part), { title: t('ask.allTomorrowTitle'), ok: t('ask.move') });
  },
  'occ.confirm': el => A.confirmOccurrence(store, el.dataset.id, el.dataset.how),
  'evening.open': () => openEvening(false),
  'evening.finish': () => finishDay(() => { ui.prev = 'today'; goBack(); }),

  // waiting for others
  'wait.resolve': el => shut(() => A.resolveWaiting(store, el.dataset.id, true)),
  'wait.reopen': el => shut(() => A.resolveWaiting(store, el.dataset.id, false)),
  'wait.toTask': el => shut(() => A.waitingToTask(store, el.dataset.id)),
  'wait.again': el => shut(() => A.setWaitingFollowUp(store, el.dataset.id, { days: Number(el.dataset.days) })),
  'wait.delete': el => askDelete(() => A.softDelete(store, 'waiting', el.dataset.id)),

  // recurring tasks
  'series.pause': el => shut(() => A.pauseSeries(store, el.dataset.id, !!el.dataset.paused)),
  'series.delete': el => askDelete(() => A.softDelete(store, 'series', el.dataset.id)),

  // event preparation
  'prep.create': el => { if (A.createPrep(store, el.dataset.id)) { uiState.fold.prep = true; render(); } },
  'prep.edit': el => openSheet({ type: 'prepedit', event: el.dataset.event, id: el.dataset.id }),
  'prep.back': el => openSheet({ type: 'event', id: el.dataset.event }),
  'prep.delete': el => askDeleteItem(() => {
    if (!A.deletePrepItem(store, el.dataset.event, el.dataset.id)) return false;
    openSheet({ type: 'event', id: el.dataset.event });
    return true;
  }),

  // lists and templates
  'list.open': el => { ui.list = el.dataset.route; render(); window.scrollTo(0, 0); },
  'stock.open': el => openSheet({ type: 'stock', id: el.dataset.id }),
  'stock.set': el => shut(() => A.setStock(store, el.dataset.id, el.dataset.stock)),
  'list.delete': el => askDelete(() => {
    const ok = A.softDelete(store, 'lists', el.dataset.id);
    if (ok && ui.list === 'l:' + el.dataset.id) ui.list = null;
    return ok;
  }),
  'item.delete': el => askDeleteItem(() => withItemDeleteUndo(el.dataset.coll || 'lists', el.dataset.list, el.dataset.id, () => A.deleteContainerItem(store, el.dataset.coll || 'lists', el.dataset.list, el.dataset.id))),
  'cat.renameOpen': el => { if (ui.sheet) { ui.sheet = { ...ui.sheet, renaming: el.dataset.name }; render(); } },
  'cat.remove': el => ask(t('confirm.removeCategory', { name: el.dataset.name }), () => A.removeCategory(store, el.dataset.coll, el.dataset.list, el.dataset.name), { title: t('ask.categoryTitle'), ok: t('ask.remove'), danger: true, keep: true }),
  'list.saveTemplate': el => shut(() => {
    const list = store.doc.lists.find(l => l.id === el.dataset.id);
    const ok = !!list && A.saveListAsTemplate(store, list.id);
    if (ok) store.notify('info', 'lists.templateSaved', { name: list.name });
    return ok;
  }),
  'tpl.use': el => shut(() => {
    const id = A.createListFromTemplate(store, el.dataset.id);
    if (!id) return false;
    const l = store.doc.lists.find(x => x.id === id);
    store.notify('info', 'lists.created', { name: l ? l.name : '' });
    ui.tab = 'lists'; ui.list = 'l:' + id; render(); window.scrollTo(0, 0);
    return true;
  }),
  'tpl.edit': el => { ui.sheet = null; ui.tab = 'lists'; ui.list = 't:' + el.dataset.id; render(); window.scrollTo(0, 0); },
  'tpl.manage': () => { ui.sheet = null; ui.tab = 'lists'; ui.list = 'templates'; render(); window.scrollTo(0, 0); },
  'tpl.delete': el => askDelete(() => {
    const ok = A.softDelete(store, 'templates', el.dataset.id);
    if (ok && ui.list && ui.list.startsWith('t:')) ui.list = 'templates';
    return ok;
  }),
  'tpl.restoreBuiltin': el => shut(() => A.restoreBuiltinTemplates(store, String(el.dataset.bases).split(',').filter(Boolean))),

  // «Повторять» (0.8.0)
  'repeat.open': el => openSheet({ type: 'repeat', coll: el.dataset.coll, id: el.dataset.id }),

  // goals (0.7.0)
  'goal.open': el => openGoal(el.dataset.id, el.dataset.step),
  'menu.goal': () => { if (ui.goal) openSheet({ type: 'goalmenu', id: ui.goal }); },
  'goal.noteOpen': el => openSheet({ type: 'goalnote', id: el.dataset.id }),
  'goal.renameOpen': el => openSheet({ type: 'goalrename', id: el.dataset.id }),
  'goal.reached': el => shut(() => A.setGoalReached(store, el.dataset.id, !!el.dataset.on)),
  'goal.pause': el => shut(() => A.setGoalPaused(store, el.dataset.id, !!el.dataset.on)),
  'goal.delete': el => askDelete(() => {
    const ok = withDeleteUndo('goals', el.dataset.id, 'undo.goalDeleted', () => A.softDelete(store, 'goals', el.dataset.id));
    if (ok && ui.goal === el.dataset.id) { ui.goal = null; render(); }
    return ok;
  }),
  'step.open': el => openSheet({ type: 'stepedit', goal: el.dataset.goal, id: el.dataset.id }),
  'step.move': el => A.moveGoalStep(store, el.dataset.goal, el.dataset.id, Number(el.dataset.dir)),
  'step.delete': el => askDeleteItem(() => withStepDeleteUndo(el.dataset.goal, el.dataset.id, () => A.deleteGoalStep(store, el.dataset.goal, el.dataset.id))),

  // calendar
  'cal.select': el => { ui.cal.sel = el.dataset.date; render(); },
  'cal.prev': () => { const n = shiftMonth(ui.cal.y, ui.cal.m, -1); Object.assign(ui.cal, { y: n.y, m: n.m }); calKeepSel(); render(); },
  'cal.next': () => { const n = shiftMonth(ui.cal.y, ui.cal.m, 1); Object.assign(ui.cal, { y: n.y, m: n.m }); calKeepSel(); render(); },
  'cal.prevYear': () => { ui.cal.y = Math.max(1900, ui.cal.y - 1); render(); },
  'cal.nextYear': () => { ui.cal.y = Math.min(2200, ui.cal.y + 1); render(); },
  'cal.today': () => { const d = dateKey(new Date()); Object.assign(ui.cal, { y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)), sel: d, mode: 'month', picker: false }); render(); },
  'cal.mode': el => { ui.cal.mode = el.dataset.mode; ui.cal.picker = false; render(); },
  'cal.pickToggle': () => { ui.cal.picker = !ui.cal.picker; render(); },
  'cal.openMonth': el => { Object.assign(ui.cal, { y: Number(el.dataset.y), m: Number(el.dataset.m), mode: 'month' }); calKeepSel(); render(); }
};

// Moving to another month selects the same day number there (or the 1st).
function calKeepSel() {
  const day = Math.min(Number(ui.cal.sel.slice(8)), new Date(ui.cal.y, ui.cal.m, 0).getDate());
  ui.cal.sel = `${String(ui.cal.y).padStart(4, '0')}-${String(ui.cal.m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const CHANGE = {
  'cleanup.pick': el => { if (!ui.cleanup) return; const k = el.dataset.key; if (el.checked) ui.cleanup.sel.add(k); else ui.cleanup.sel.delete(k); render(); },
  'task.toggle': el => withTaskUndo(el.dataset.id, el.checked ? 'undo.checked' : 'undo.unchecked', () => A.setTaskDone(store, el.dataset.id, el.checked)),
  'milestone.toggle': el => A.setMilestoneDone(store, el.dataset.project, el.dataset.id, el.checked),
  'step.toggle': el => withStepUndo(el.dataset.goal, el.dataset.id, el.checked ? 'undo.stepChecked' : 'undo.stepUnchecked', () => A.setGoalStepDone(store, el.dataset.goal, el.dataset.id, el.checked)),
  'item.toggle': el => A.setListItemDone(store, el.dataset.list, el.dataset.id, el.checked),
  'buy.toggle': el => { if (el.checked) A.markBought(store, el.dataset.id); },
  'prep.toggle': el => A.setPrepDone(store, el.dataset.event, el.dataset.id, el.checked),
  'qty.set': el => A.setQuantity(store, el.dataset.id, el.value),
  // edit form: show only the fields that make sense for the chosen kind
  'rule.freq': el => { for (const f of el.form.querySelectorAll('[data-freq]')) f.hidden = !f.dataset.freq.split(' ').includes(el.value); },
  'repeat.chip': el => { const r = el.form.querySelector('input[name=preset][value=days]'); if (r) r.checked = true; },
  'groups.toggle': el => A.setGroupsEnabled(store, el.checked),
  // 0.10.2: a day picked in the phone's calendar («Сбросить» there means «без даты»)
  'quick.pick': el => {
    const v = el.value;
    if (!v) { ui.quick.mode = 'none'; ui.quick.date = null; }
    else if (v === ui.quickDate) { ui.quick.mode = 'base'; ui.quick.date = null; }
    else if (v === addDays(ui.quickDate, 1) && ui.quickDate === ui.today) { ui.quick.mode = 'tomorrow'; ui.quick.date = null; }
    else { ui.quick.mode = 'date'; ui.quick.date = v; }
    syncQuickDay(el);
  },
  'quick.start': el => { store.setDevice({ quickStart: el.checked ? 'none' : 'today' }); render(); },
  'edit.group': el => {
    const box = el.form.querySelector('[data-newgroup]');
    if (!box) return;
    box.hidden = el.value !== A.NEW_GROUP;
    if (!box.hidden) box.querySelector('input').focus();
  },
  'edit.kind': el => { for (const f of el.form.querySelectorAll('[data-show]')) f.hidden = !f.dataset.show.split(' ').includes(el.value); },
  'import.file': el => importFile(el)
};

const FORMS = {
  'task.quickAdd': () => quickRun(),
  'event.add': f => A.addEvent(store, { title: val(f, 'title'), start: val(f, 'start') }),
  'project.add': f => A.addProject(store, { name: val(f, 'name'), total: val(f, 'total'), unit: val(f, 'unit') }),
  'milestone.add': f => {
    ui.refocus = `form[data-form="milestone.add"][data-project="${CSS.escape(f.dataset.project)}"]`;
    A.addMilestone(store, f.dataset.project, val(f, 'title'));
  },
  'list.add': f => shut(() => {
    const id = A.addList(store, val(f, 'name'));
    if (id && typeof id === 'string') { ui.list = 'l:' + id; render(); window.scrollTo(0, 0); }
    return !!id;
  }),
  'list.rename': f => shut(() => A.renameContainer(store, 'lists', f.dataset.list, val(f, 'name'))),
  'cleanup.run': f => shut(() => runCleanupNow(f.dataset.scope)),
  'nodate.add': f => shut(() => A.addTasksFromText(store, val(f, 'text'), 'none')),
  'items.add': f => shut(() => A.addContainerItems(store, f.dataset.coll, f.dataset.list, val(f, 'text'), val(f, 'category').trim() || null)),
  'home.add': f => shut(() => {
    const ok = A.addHomeItems(store, val(f, 'text'));
    if (ok === true) store.notify('info', 'lists.homeDup'); // nothing new: every name was already there
    return ok;
  }),
  'item.edit': f => shut(() => A.editContainerItem(store, f.dataset.coll, f.dataset.list, f.dataset.item, { title: val(f, 'title'), category: val(f, 'category').trim() || null })),
  'cat.add': f => A.addCategory(store, f.dataset.coll, f.dataset.list, val(f, 'name')),
  'cat.rename': f => {
    if (A.renameCategory(store, f.dataset.coll, f.dataset.list, f.dataset.name, val(f, 'name'))) { if (ui.sheet) ui.sheet = { ...ui.sheet, renaming: null }; render(); }
  },
  'tpl.add': f => shut(() => {
    const id = A.addTemplate(store, val(f, 'name'));
    if (id && typeof id === 'string') { ui.tab = 'lists'; ui.list = 't:' + id; }
    return !!id;
  }),
  'tpl.rename': f => shut(() => A.renameContainer(store, 'templates', f.dataset.list, val(f, 'name'))),
  'import.paste': f => previewImportText(val(f, 'text')),
  'onboarding.save': f => A.finishOnboarding(store, timeValues(f)),
  'day.save': f => { if (A.setDaySettings(store, timeValues(f))) store.notify('info', 'day.saved'); },
  'evening.save': f => { if (A.setEveningSettings(store, { enabled: f.elements.namedItem('enabled').checked, time: val(f, 'time') })) store.notify('info', 'evening.saved'); },
  'evening.add': f => { ui.refocus = 'form[data-form="evening.add"]'; A.addTaskSpecs(store, [{ title: val(f, 'title').trim(), kind: 'day', date: A.addDaysKey(ui.today, 1), time: null, deadline: null }]); },

  // editing (inside sheets)
  'task.edit': f => shut(() => A.editTask(store, f.dataset.id, { title: val(f, 'title'), kind: val(f, 'kind'), date: val(f, 'date'), time: val(f, 'time'), deadline: val(f, 'deadline'),
    // 0.10.0: only when task groups are on (the form then has «Группа»)
    ...(f.elements.namedItem('group') ? { group: val(f, 'group'), newGroup: val(f, 'newGroup') } : {}) })),
  // task groups (0.10.0)
  'group.add': f => shut(() => {
    const name = val(f, 'title').trim();
    const id = A.addGroup(store, name);
    if (id) store.notify('info', 'groups.created', { name });
    return !!id;
  }),
  'group.addTasks': f => shut(() => A.addTasksFromText(store, val(f, 'text'), 'none', '', f.dataset.id)),
  'group.rename': f => shut(() => A.renameGroup(store, f.dataset.id, val(f, 'title'))),
  'event.edit': f => shut(() => A.editEvent(store, f.dataset.id, { title: val(f, 'title'), start: val(f, 'start'), end: val(f, 'end') })),
  'task.moveDate': f => shut(() => withTaskUndo(f.dataset.id, 'undo.moved', () => A.moveTask(store, f.dataset.id, 'day', val(f, 'date')))),
  'review.date': f => shut(() => A.reviewTask(store, f.dataset.id, 'date', val(f, 'date'), f.dataset.part)),
  'convert.go': f => shut(() => {
    const confirmed = f.dataset.confirmed === '1';
    const ok = f.dataset.from === 'task'
      ? A.convertTaskToEvent(store, f.dataset.id, { date: val(f, 'date'), time: val(f, 'time'), confirmed })
      : A.convertEventToTask(store, f.dataset.id, { confirmed });
    if (ok) store.notify('info', 'conv.done');
    return ok;
  }),
  'prep.add': f => {
    ui.refocus = `form[data-form="prep.add"][data-event="${CSS.escape(f.dataset.event)}"]`;
    A.addPrepItems(store, f.dataset.event, val(f, 'title'));
  },
  'prep.edit': f => { if (A.editPrepItem(store, f.dataset.event, f.dataset.id, val(f, 'title'))) openSheet({ type: 'event', id: f.dataset.event }); },

  // waiting for others
  'wait.add': f => shut(() => A.addWaiting(store, { title: val(f, 'title'), from: val(f, 'from'), followUp: val(f, 'followUp') })),
  'waiting.edit': f => shut(() => A.editWaiting(store, f.dataset.id, { title: val(f, 'title'), from: val(f, 'from'), followUp: val(f, 'followUp'), note: val(f, 'note') })),

  // recurring tasks
  'series.add': f => shut(() => A.addSeries(store, seriesValues(f))),
  'series.edit': f => shut(() => A.editSeries(store, f.dataset.id, seriesValues(f), f.elements.namedItem('applyOpen').checked)),

  // «Повторять» (0.8.0): the record becomes the first occurrence of a new rule; an event's card opens again to show it.
  'repeat.save': f => shut(() => {
    const coll = f.dataset.coll, id = f.dataset.id;
    const sid = A.repeatRecord(store, coll, id, repeatValues(f));
    if (!sid) return false;
    const s = store.doc.series.find(x => x.id === sid);
    if (s) store.notify('info', 'repeat.done', { rule: ruleText(s) });
    if (coll === 'events') openSheet({ type: 'event', id });
    return sid;
  }),

  // goals (0.7.0)
  'goal.add': f => shut(() => {
    const id = A.addGoal(store, { title: val(f, 'title'), steps: val(f, 'steps') });
    if (id && typeof id === 'string') { ui.tab = 'goals'; ui.goal = id; render(); window.scrollTo(0, 0); }
    return !!id;
  }),
  'steps.add': f => shut(() => A.addGoalSteps(store, f.dataset.goal, val(f, 'text'))),
  'goal.note': f => shut(() => A.setGoalNote(store, f.dataset.goal, val(f, 'note'))),
  'goal.rename': f => shut(() => A.renameGoal(store, f.dataset.goal, val(f, 'title'))),
  'step.edit': f => shut(() => A.editGoalStep(store, f.dataset.goal, f.dataset.id, val(f, 'title'))),

  // calendar
  'cal.go': f => {
    const y = Number(val(f, 'y')), m = Number(val(f, 'm'));
    if (Number.isInteger(y) && y >= 1900 && y <= 2200 && m >= 1 && m <= 12) { Object.assign(ui.cal, { y, m, picker: false }); calKeepSel(); render(); }
  }
};

const checkedDays = f => [...f.querySelectorAll('input[name=days]:checked')].map(i => Number(i.value));
const seriesValues = f => ({ title: val(f, 'title'), freq: val(f, 'freq'), interval: val(f, 'interval'), mode: val(f, 'mode'), startDate: val(f, 'startDate'), time: val(f, 'time'), kind: val(f, 'kind') === 'event' ? 'event' : null, until: val(f, 'until'), monthBy: val(f, 'monthBy'), endTime: val(f, 'endTime'), days: checkedDays(f) });
// «Повторять»: the chosen line → a rule. Weekdays count only with «По дням недели».
const REPEAT_PRESETS = { daily: ['daily', 1], weekly: ['weekly', 1], days: ['weekly', 1], biweekly: ['weekly', 2], monthly: ['monthly', 1], yearly: ['yearly', 1] };
function repeatValues(f) {
  const p = (f.querySelector('input[name=preset]:checked') || {}).value || 'weekly';
  const [freq, interval] = REPEAT_PRESETS[p] || REPEAT_PRESETS.weekly;
  return { freq, interval, days: p === 'days' ? checkedDays(f) : null, until: val(f, 'until') };
}

const errText = e => (e && e.key ? m(e.key, e.params) : (e && e.message) || String(e));

function run(fn, el, extra) {
  try {
    const r = fn(el, extra);
    if (r && typeof r.catch === 'function') r.catch(e => store.notify('error', 'notice.genericError', { msg: errText(e) }));
  } catch (e) {
    console.error(e);
    store.notify('error', 'notice.genericError', { msg: errText(e) });
  }
}

// A swipe or a long press must not also count as a tap on the row.
let suppressUntil = 0;
document.addEventListener('click', e => {
  if (Date.now() < suppressUntil) { e.preventDefault(); e.stopPropagation(); }
}, true);

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  if (el.matches('input, select, textarea')) return; // these act on "change"
  const fn = CLICK[el.dataset.action];
  if (fn) { e.preventDefault(); run(fn, el); }
});

document.addEventListener('change', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = CHANGE[el.dataset.action];
  if (fn) run(fn, el);
});

document.addEventListener('submit', e => {
  const f = e.target;
  e.preventDefault();
  const fn = FORMS[f.dataset.form];
  if (!fn) return;
  ui.inSubmit = true;
  try { run(fn, f, e.submitter); } finally { ui.inSubmit = false; }
});

// Rows that look like buttons also answer to the keyboard.
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && ui.sheet) { closeSheet(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="button"][data-action]')) {
    e.preventDefault();
    e.target.click();
  }
});

// Remember the fast-entry draft as it is typed, so redraws never lose it.
function rememberQuickDraft(e) {
  const f = e.target.form;
  if (f && f.dataset.form === 'task.quickAdd' && e.target.name === 'text') {
    ui.quick.text = e.target.value;
    // The question belongs to the line as it was; once the text is edited the line may differ or
    // have moved, so the question is dropped (nothing is added or removed) and asked again on submit.
    if (ui.quick.ask) { ui.quick.ask = null; render(); }
  }
}
function onSearchInput(e) {
  const f = e.target.form;
  if (!f || f.dataset.form !== 'search' || !ui.sheet || ui.sheet.type !== 'search') return;
  ui.sheet.q = e.target.value;
  const box = document.querySelector('#search-results');
  if (box) box.innerHTML = searchResultsHtml(store.doc, ui.sheet);
  // the sheet's stored HTML follows, so the next redraw finds nothing to rebuild (the field keeps its focus)
  lastSheetHtml = renderSheet(store.doc, makeCtx());
}
// 0.9.3: a name box (textarea[data-title]) grows with its text; pasted line breaks become spaces.
function growTitle(el) {
  el.style.height = 'auto';
  const cs = getComputedStyle(el);
  el.style.height = `${el.scrollHeight + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth)}px`;
}
function growTitles() { document.querySelectorAll('#sheet-root textarea[data-title], #main textarea[data-title]').forEach(growTitle); }
function onTitleInput(e) {
  const el = e.target;
  if (!el.matches || !el.matches('textarea[data-title]')) return;
  if (/[\r\n]/.test(el.value)) {
    const at = el.selectionStart;
    const before = el.value.slice(0, at).replace(/\s*[\r\n]+\s*/g, ' ');
    el.value = before + el.value.slice(at).replace(/\s*[\r\n]+\s*/g, ' ');
    try { el.setSelectionRange(before.length, before.length); } catch { /* ignore */ }
  }
  growTitle(el);
}
// Enter in a name box saves, as it did when the name was a one-line field.
document.addEventListener('keydown', e => {
  const el = e.target;
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing || !el.matches || !el.matches('textarea[data-title]') || !el.form) return;
  e.preventDefault();
  if (el.form.requestSubmit) el.form.requestSubmit();
  else { const b = el.form.querySelector('[type="submit"]'); if (b) b.click(); }
});
document.addEventListener('input', onTitleInput);
document.addEventListener('input', onSearchInput);
document.addEventListener('input', rememberQuickDraft);
document.addEventListener('input', rememberOnboardingDraft);
document.addEventListener('change', rememberOnboardingDraft);

// ---------- swipe (indentation) and long press on rows ----------

const ROW_SEL = '.trow, .tailrow, .erow, .wrow, .srow, .gsrow';
const SWIPE_MIN = 44;
let gesture = null;

function openRowMenu(row) {
  const id = row.dataset.id;
  if (!id) return;
  if (row.matches('.gsrow')) { openSheet({ type: 'stepedit', goal: row.dataset.goal, id }); return; }
  const type = row.matches('.erow') ? 'eventmenu' : row.matches('.wrow') ? 'waitmenu' : row.matches('.srow') ? 'seriesmenu' : 'taskmenu';
  openSheet({ type, id, part: row.matches('.tailrow') ? row.querySelector('[data-part]') && row.querySelector('[data-part]').dataset.part : undefined });
}

function endGesture() {
  if (!gesture) return;
  clearTimeout(gesture.timer);
  gesture.row.style.transform = '';
  gesture.row.classList.remove('swiping');
  gesture = null;
}

document.addEventListener('pointerdown', e => {
  if (ui.sheet || (e.pointerType === 'mouse' && e.button !== 0)) return;
  if (e.pointerType === 'touch' && e.clientX < BACK_EDGE && canGoBack()) return; // 0.10.1: the left edge swipes back
  const row = e.target.closest && e.target.closest(ROW_SEL);
  // a row that can be moved by holding it (0.10.0: tasks) keeps only the swipe here; holding it lifts it (below)
  const movable = !!row && row.hasAttribute('data-drag');
  if (!row || (movable && !row.hasAttribute('data-swipe')) || e.target.closest('input, button, a, select, textarea')) return;
  endGesture();
  gesture = { row, x: e.clientX, y: e.clientY, mode: null, swipe: row.hasAttribute('data-swipe'), pid: e.pointerId, dx: 0 };
  if (!movable) gesture.timer = setTimeout(() => {
    if (gesture && gesture.mode === null) { gesture.mode = 'long'; suppressUntil = Infinity; const r = gesture.row; endGesture(); openRowMenu(r);
      // if the release never reaches the page (the row was redrawn under the finger), do not stay blocked
      setTimeout(() => { if (suppressUntil === Infinity) suppressUntil = Date.now() + 400; }, 3000); }
  }, 520);
});

document.addEventListener('pointermove', e => {
  const g = gesture;
  if (!g || e.pointerId !== g.pid) return;
  const dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (g.mode === null) {
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { endGesture(); return; } // vertical: that is scrolling
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) clearTimeout(g.timer);               // moved: not a long press
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
      if (!g.swipe) { endGesture(); return; }
      g.mode = 'swipe';
      g.row.classList.add('swiping');
    }
  }
  if (g.mode === 'swipe') {
    g.dx = dx;
    g.row.style.transform = `translateX(${Math.max(-30, Math.min(30, dx / 2))}px)`;
  }
});

document.addEventListener('pointerup', e => {
  const g = gesture;
  if (suppressUntil === Infinity) suppressUntil = Date.now() + 400; // the long press has been released
  if (!g || e.pointerId !== g.pid) return;
  const mode = g.mode, dx = g.dx, id = g.row.dataset.id;
  endGesture();
  if (mode === 'swipe') {
    suppressUntil = Date.now() + 400;
    const task = store.doc.tasks.find(x => x.id === id && !x.deletedAt);
    if (task && dx >= SWIPE_MIN && !task.indent) A.setIndent(store, id, true);
    else if (task && dx <= -SWIPE_MIN && task.indent) A.setIndent(store, id, false);
  }
});
document.addEventListener('pointercancel', () => { endGesture(); if (suppressUntil === Infinity) suppressUntil = Date.now() + 400; });

// ---------- moving rows by long press (0.9.2): ordinary lists, templates, the steps of a goal ----------
// Hold a row still for a moment: it lifts; move the finger up or down: the neighbours make room; release: the new
// order is saved. Moving the finger before the row lifts is ordinary scrolling. Touch uses touch events (so the page
// can be kept from scrolling while a row is lifted); a mouse or pen uses pointer events.
// 0.10.0, tasks (owner's request): the same, within one day or one section; a task lifted and let go without
// moving opens its menu, which a long press opened before; a sideways swipe still indents it.
const DRAG_HOLD = 450;
let drag = null;

const dragRowsOf = row => [...row.parentElement.children].filter(r => r.dataset && r.dataset.drag === row.dataset.drag);
function dragClear(d) {
  for (const r of d.rows || [d.row]) { r.style.transform = ''; r.classList.remove('lifted', 'drag-shift'); }
  document.documentElement.classList.remove('dragging');
}
function dragCancel() {
  const d = drag; if (!d) return;
  clearTimeout(d.timer); dragClear(d); drag = null;
  if (d.active) suppressUntil = Date.now() + 400;
}
function dragStart(row, x, y, pid) {
  dragCancel();
  drag = { row, x, y, pid, active: false };
  drag.timer = setTimeout(() => {
    const d = drag; if (!d || !d.row.isConnected) return;
    d.active = true;
    if (gesture && gesture.row === d.row) endGesture(); // held still: not a swipe any more
    d.rows = dragRowsOf(d.row);
    d.idx = d.to = d.rows.indexOf(d.row);
    d.scroll0 = window.scrollY;
    d.mids = d.rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2 + d.scroll0; });
    d.h = d.row.getBoundingClientRect().height;
    for (const r of d.rows) if (r !== d.row) r.classList.add('drag-shift');
    d.row.classList.add('lifted');
    document.documentElement.classList.add('dragging');
    suppressUntil = Infinity;
  }, DRAG_HOLD);
}
function dragMove(x, y) {
  const d = drag; if (!d) return false;
  if (!d.active) { if (Math.abs(x - d.x) > 8 || Math.abs(y - d.y) > 8) dragCancel(); return false; }
  if (y < 80) window.scrollBy(0, -10); else if (y > window.innerHeight - 150) window.scrollBy(0, 10);
  const dy = y - d.y + (window.scrollY - d.scroll0);
  if (Math.abs(y - d.y) > 8) d.moved = true;
  d.row.style.transform = `translateY(${dy}px)`;
  const centre = d.mids[d.idx] + dy;
  d.to = d.mids.filter((m, j) => j !== d.idx && m < centre).length;
  d.rows.forEach((r, j) => {
    if (j === d.idx) return;
    const shift = d.idx < d.to && j > d.idx && j <= d.to ? -d.h : d.to < d.idx && j >= d.to && j < d.idx ? d.h : 0;
    r.style.transform = shift ? `translateY(${shift}px)` : '';
  });
  return true;
}
function dragEnd() {
  const d = drag; if (!d) return;
  clearTimeout(d.timer);
  if (!d.active) { drag = null; return; }
  const ids = d.rows.map(r => r.dataset.id);
  const [moved] = ids.splice(d.idx, 1);
  ids.splice(d.to, 0, moved);
  dragClear(d); drag = null;
  suppressUntil = Date.now() + 400;
  if (d.to === d.idx) { if (!d.moved && d.row.matches('.trow') && d.row.isConnected) openRowMenu(d.row); return; }
  const [kind, owner] = d.row.dataset.drag.split('|');
  if (kind === 'goal') A.reorderSteps(store, owner, ids);
  else if (kind === 'tasks') A.reorderTasks(store, ids);
  else A.reorderItems(store, kind, owner, ids);
}
const dragRowAt = target => {
  if (ui.sheet || !target.closest || target.closest('input, button, a, select, textarea')) return null;
  return target.closest('[data-drag]');
};
document.addEventListener('touchstart', e => {
  if (e.touches.length !== 1) { dragCancel(); return; }
  const row = dragRowAt(e.target);
  if (row) dragStart(row, e.touches[0].clientX, e.touches[0].clientY, 'touch');
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!drag || drag.pid !== 'touch') return;
  if (dragMove(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault(); // a lifted row: the page does not scroll
}, { passive: false });
document.addEventListener('touchend', () => { if (drag && drag.pid === 'touch') dragEnd(); });
document.addEventListener('touchcancel', () => { if (drag && drag.pid === 'touch') dragCancel(); });
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' || e.button !== 0) return;
  const row = dragRowAt(e.target);
  if (row) dragStart(row, e.clientX, e.clientY, e.pointerId);
});
document.addEventListener('pointermove', e => { if (drag && drag.pid === e.pointerId) dragMove(e.clientX, e.clientY); });
document.addEventListener('pointerup', e => { if (drag && drag.pid === e.pointerId) dragEnd(); });

// ---------- a swipe to the right goes back (0.10.1) ----------
// The owner: «выходить свайпом слева направо, как бы убирая эту страницу». On a screen with «‹ …» at the top
// (Вечер, Настройки, Копии и данные, a list, a goal …) the page follows the finger to the right; let go past a third
// of the width, or with a quick flick, and it goes back. It starts anywhere except on a row that has its own swipe
// (a task: indent), a field, or while a panel is open; from the very left edge it always works. Touch only: with a
// mouse there is the back button.
const BACK_EDGE = 24;
let backSwipe = null;
const canGoBack = () => !ui.sheet && !$('#back-btn').hidden;
function backSwipeStart(e) {
  backSwipe = null;
  if (e.touches.length !== 1 || !canGoBack() || (drag && drag.active)) return;
  const p = e.touches[0];
  const edge = p.clientX < BACK_EDGE;
  if (!edge && e.target.closest && e.target.closest('[data-swipe], input, textarea, select, [contenteditable]')) return;
  backSwipe = { x: p.clientX, y: p.clientY, t: Date.now(), on: false, dx: 0 };
}
function backSwipeMove(e) {
  const b = backSwipe;
  if (!b) return;
  const p = e.touches[0];
  const dx = p.clientX - b.x, dy = p.clientY - b.y;
  if (!b.on) {
    if ((drag && drag.active) || dx < -10 || (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx))) { backSwipe = null; return; } // scrolling, or a lifted row
    if (!(dx > 12 && dx > Math.abs(dy) * 1.5)) return;
    b.on = true;
    if (drag) dragCancel();
    endGesture();
    $('#main').classList.add('swipe-back');
  }
  e.preventDefault();
  b.dx = Math.max(0, dx);
  const main = $('#main');
  main.style.transform = `translateX(${b.dx}px)`;
  main.style.opacity = String(1 - Math.min(0.4, b.dx / window.innerWidth * 0.5));
}
function backSwipeEnd(cancelled = false) {
  const b = backSwipe;
  backSwipe = null;
  if (!b || !b.on) return;
  suppressUntil = Date.now() + 400;
  const main = $('#main');
  const w = window.innerWidth;
  const go = !cancelled && (b.dx > w / 3 || (b.dx > 60 && b.dx / Math.max(1, Date.now() - b.t) > 0.6));
  main.classList.remove('swipe-back');
  main.classList.add('swipe-back-anim');
  main.style.transform = go ? `translateX(${w}px)` : '';
  main.style.opacity = go ? '0' : '';
  setTimeout(() => {
    if (go) goBack();
    main.classList.remove('swipe-back-anim');
    main.style.transform = '';
    main.style.opacity = '';
  }, go ? 170 : 210);
}
document.addEventListener('touchstart', backSwipeStart, { passive: true });
document.addEventListener('touchmove', backSwipeMove, { passive: false });
document.addEventListener('touchend', () => backSwipeEnd());
document.addEventListener('touchcancel', () => backSwipeEnd(true));

// A right click opens the same menu as a long press.
document.addEventListener('contextmenu', e => {
  if (drag) { e.preventDefault(); return; } // a long press that lifts a row is not a right click
  const row = e.target.closest && e.target.closest(ROW_SEL);
  if (row && !ui.sheet && !e.target.closest('input, textarea, select')) { e.preventDefault(); openRowMenu(row); }
});

// ---------- keyboard: keep the sheet and «＋» above it ----------

if (window.visualViewport) {
  const vv = window.visualViewport;
  const update = () => {
    const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    document.documentElement.style.setProperty('--kb', kb + 'px');
    document.documentElement.classList.toggle('kb-open', kb > 120);
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  update();
}

// ---------- keeping "today" current, other windows ----------

// «Сегодня» switches at the planning-day cutoff; at midnight only the
// calendar-date hint and event labels change.
function checkDayChange() {
  const changed = store.planningToday() !== ui.today || dateKey(new Date()) !== ui.calendarToday;
  if (store.planningToday() !== ui.today) housekeeping();   // a new planning day: recurring tasks come due
  if (changed) render();
  maybeOpenEvening();
}
setInterval(checkDayChange, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    housekeeping();
    checkDayChange();
    if (ui.swReg) ui.swReg.update().catch(() => {});
  }
});

// Another tab/window of the app saved data: reload it instead of overwriting it later.
window.addEventListener('storage', e => {
  if (e.key === KEYS.language) {
    setLang(readLanguage(storage));
    render();
  }
  if (e.key === KEYS.appearance) {
    ui.appearance = readAppearance(storage);
    applyAppearance(ui.appearance);
    render();
  }
  if (e.key === KEYS.data && store.reload()) {
    store.notify('info', 'notice.otherWindow');
  }
});

// ---------- installed app: offline cache and updates ----------

function applyUpdate() {
  const w = ui.swReg && ui.swReg.waiting;
  ui.updating = true;
  if (w) w.postMessage('skip-waiting'); else location.reload();
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) { ui.swState = m('sw.unavailable'); return; }
  try {
    const reg = await navigator.serviceWorker.register('./sw.js');
    ui.swReg = reg;
    const check = () => {
      const before = JSON.stringify(ui.swState) + '|' + ui.updateReady;
      ui.swState = m(reg.active ? 'sw.ready' : 'sw.installing');
      if (reg.waiting && navigator.serviceWorker.controller) ui.updateReady = true;
      // Redraw only when something visible changed (state shows on «Данные», update banner everywhere).
      if (before !== JSON.stringify(ui.swState) + '|' + ui.updateReady && (ui.tab === 'data' || ui.tab === 'about' || ui.updateReady)) render();
    };
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      if (w) w.addEventListener('statechange', check);
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (ui.updating) location.reload(); // only after the user pressed the update button
    });
    await navigator.serviceWorker.ready;
    check();
  } catch (e) {
    ui.swState = m('sw.error', { msg: e.message });
  }
}

async function refreshStorageInfo() {
  const info = { persisted: null, usage: null, quota: null };
  const s = navigator.storage;
  try {
    if (s && s.persisted) info.persisted = await s.persisted();
    if (s && s.persist && info.persisted === false) info.persisted = await s.persist();
  } catch { /* unsupported */ }
  try {
    if (s && s.estimate) { const e = await s.estimate(); info.usage = e.usage; info.quota = e.quota; }
  } catch { /* unsupported */ }
  ui.storageInfo = info;
  if (ui.tab === 'data' || ui.tab === 'about') render();
}

// ---------- start ----------
housekeeping();
render();
maybeOpenEvening();
window.__organizerReady = true;
registerServiceWorker();
refreshStorageInfo();
