// Bottom sheets and menus (0.5.0). Everything that used to sit permanently on a screen —
// forms, date buttons, list management — opens here only when asked for.
// renderSheet(doc, ctx) returns the HTML of the open sheet, or '' when there is none (or when
// the record it is about no longer exists). app.js puts the HTML into #sheet-root.

import { esc } from './util.js';
import { t, formatDay, weekdayLong, weekdayShort, dayLong, getLang, LANGS, LANG_NAMES } from './i18n.js';
import { isoWeekday, addDays } from './dates.js';
import { ICONS } from './icons.js';
import { editTaskForm, editEventForm, foldBlock, titleField } from './components.js';
import { seriesEditForm, ruleFields, ruleText, weekdayChips } from './view-tasks.js';
import { activeProjects, doneLast, waitingPeople, groupsOn, liveGroups } from './selectors.js';
import { listTemplates, categoriesOf, missingBuiltins } from './templates.js';
import { stockOf, STOCK_ORDER } from './home.js';
import { getContainer } from './view-lists.js';
import { MODES } from './appearance.js';
import { searchBody } from './view-search.js';
import { confirmBody } from './view-cleanup.js';
import { taskConversionLosses, eventConversionLosses } from './actions.js';
import { findGoal } from './goals.js';
import { newGoalBody, addStepsBody, noteBody, renameBody, stepBody, goalMenuItems } from './view-goals.js';

const alive = r => !r.deletedAt;
const find = (arr, id) => (arr || []).find(x => x.id === id && alive(x)) || null;

function sheet(title, body, cls = '') {
  return `<div class="scrim" data-action="sheet.close"></div>
    <div class="sheet${cls ? ' ' + cls : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-head"><h2 class="grow">${esc(title)}</h2>
        <button type="button" class="icon-btn" data-action="sheet.close" aria-label="${esc(t('btn.close'))}">${ICONS.close}</button></div>
      <div class="sheet-body">${body}</div>
    </div>`;
}

const item = (action, label, attrs = '', cls = '') =>
  `<button type="button" class="menuitem${cls ? ' ' + cls : ''}" data-action="${action}"${attrs ? ' ' + attrs : ''}>${esc(label)}</button>`;
const idAttr = id => `data-id="${esc(id)}"`;
const menu = items => `<div class="menu">${items.join('')}</div>`;
const seg = (label, buttons) => `<div class="segrow"><span class="small muted">${esc(label)}</span><div class="seg" role="group" aria-label="${esc(label)}">${buttons}</div></div>`;
const segBtn = (action, mode, current, label) =>
  `<button type="button" class="${current === mode ? 'on' : ''}" data-action="${action}" data-mode="${mode}" aria-pressed="${current === mode}">${esc(label)}</button>`;

// ---------- the «···» menu of the page header ----------

function appMenu(doc, ctx) {
  const rows = [item('go', t('menu.evening'), 'data-tab="evening"'), item('go', t('tab.settings'), 'data-tab="settings"'),
    item('go', t('menu.data'), 'data-tab="data"'), item('cleanup.start', t('menu.cleanup'), 'data-mode="home"')];
  if (activeProjects(doc).length) rows.push(item('go', t('tab.projects'), 'data-tab="projects"'));
  rows.push(item('go', t('menu.about'), 'data-tab="about"'));
  rows.push(ctx.finishedEarly ? item('day.undoFinish', t('day.undoFinish')) : item('day.finish', t('day.finish')));
  const appearance = seg(t('set.appearance'), MODES.map(m => segBtn('appearance.set', m, ctx.appearance, t(m === 'light' ? 'set.light' : m === 'dark' ? 'set.dark' : 'set.system'))).join(''));
  const lang = seg(t('set.language'), LANGS.map(c => segBtn('language.set', c, ctx.language, LANG_NAMES[c])).join(''));
  return sheet(t('menu.title'), menu(rows) + lang + appearance);
}

// ---------- fast entry ----------

function quickSheet(doc, ctx, s) {
  const q = ctx.ui.quick;
  // 0.8.0: «Сегодня / Завтра» for the lines that name no day — offered when the box adds to today (not from another
  // calendar date). It starts on «Сегодня» every time; a day written in the line itself still wins.
  // 0.10.2 (a compromise with a tester, no new buttons): tapping the chosen one again leaves the lines without a
  // date; the line «На …» opens the phone's calendar for any day; ⚙ can make «без даты» the start (per device).
  const switchable = s.date === ctx.today;
  const mode = q.mode || 'base';
  const day = quickDayOf(mode, s.date, q.date);
  let ask = '';
  if (q.ask) {
    const a = q.ask;
    const when = a.repeat // 0.9.0: a line with repeat words — say the rule, not one date
      ? `${ruleText({ freq: a.repeat.freq, interval: a.repeat.interval, days: a.repeat.days })}${a.repeat.until ? t('quick.repeatUntil', { day: { $day: a.repeat.until } }) : ''}, ${a.time}`
      : `${formatDay(a.date)}${a.time ? ', ' + a.time : ''}`;
    ask = `<div class="banner info"><b>${esc(t('quick.askTitle', { title: a.title, when }))}</b><br>${esc(t('quick.askHint'))}
      <div class="moves"><button type="button" class="primary" data-action="quick.asTask">${esc(t('quick.asTask'))}</button>
        <button type="button" data-action="quick.asEvent">${esc(t('quick.asEvent'))}</button>
        <button type="button" data-action="quick.asText">${esc(t('quick.asText'))}</button>
        <button type="button" class="quiet" data-action="quick.askCancel">${esc(t('quick.askCancel'))}</button></div></div>`;
  }
  return sheet(t('quick.title'), `${ask}
    <form data-form="task.quickAdd" autocomplete="off">
      <textarea name="text" rows="4" data-focus placeholder="${esc(t('quick.placeholder'))}" aria-label="${esc(t('quick.title'))}" enterkeyhint="enter" autocapitalize="sentences">${esc(q.text)}</textarea>
      ${switchable ? `${quickDayLabel(day, ctx.today)}
      <div class="line"><div class="seg" role="group" aria-label="${esc(t('quick.dayAria'))}">
          ${quickDayButton('base', mode, t('quick.today'))}${quickDayButton('tomorrow', mode, t('quick.tomorrow'))}</div>
        <button type="submit" class="primary push">${esc(t('btn.add'))}</button></div>`
      : `<div class="line"><span class="grow">${quickDayLabel(day, ctx.today)}</span>
        <button type="submit" class="primary">${esc(t('btn.add'))}</button></div>`}
    </form>`, 'sheet-quick');
}

// 0.10.2: the day of «Новые дела»: 'base' (today, or the date opened from the Calendar), 'tomorrow', 'date' (picked
// in the phone's calendar) or 'none' (no date). Shared with app.js so both always agree.
export function quickDayOf(mode, base, picked) {
  if (mode === 'none') return null;
  if (mode === 'tomorrow') return addDays(base, 1);
  if (mode === 'date' && picked) return picked;
  return base;
}
// «На пт, 9 окт» / «Без даты»: tapping it opens the phone's calendar (a transparent date field over the text).
export function quickDayLabel(day, today) {
  return `<div class="muted small quick-to"><span class="quick-to-text">${esc(day ? t('quick.to', { day: { $day: day } }) : t('quick.noDate'))}</span>${ICONS.calendar}
    <input type="date" class="quick-pick" data-action="quick.pick" value="${esc(day || today)}" aria-label="${esc(t('quick.pickAria'))}"></div>`;
}
export function quickDayButton(v, mode, label) {
  const on = mode === v;
  return `<button type="button" data-action="quick.day" data-v="${v}"${on ? ' class="on"' : ''} aria-pressed="${on}">${esc(label)}</button>`;
}

// ---------- row menus ----------

// «Хранить всегда» / «Не хранить всегда»: a record marked this way is never offered for cleanup.
const keepItem = (coll, r) => item('keep.toggle', t(r.keep ? 'cleanup.unkeep' : 'cleanup.keepForever'), `data-coll="${coll}" ${idAttr(r.id)} data-on="${r.keep ? '' : '1'}"`);

// ---------- «Повторять» (0.8.0) ----------

// «Повторяется: каждую неделю» under a task or event that belongs to a rule.
function seriesNote(doc, r) {
  const s = r.seriesId && doc.series.find(x => x.id === r.seriesId && !x.deletedAt);
  return s ? `<p class="muted small">${esc(t('repeat.repeats', { rule: ruleText(s) }))}</p>` : '';
}
// «Повторять» for a record without a rule; «Изменить повтор» (the rule's editor) for one that has a live rule.
// As a row of the actions list (0.9.1: one calm list of equal rows instead of buttons of different sizes).
function repeatItem(doc, r, coll) {
  if (r.seriesId) {
    const s = doc.series.find(x => x.id === r.seriesId && !x.deletedAt);
    return s ? [item('edit.open', t('repeat.edit'), `data-kind="series" ${idAttr(s.id)}`)] : [];
  }
  return [item('repeat.open', t('repeat.btn'), `data-coll="${coll}" ${idAttr(r.id)}`)];
}

// The actions under a task or event (card or editor): equal rows, «Удалить» last in red.
function taskActions(doc, task) {
  return menu([...repeatItem(doc, task, 'tasks'),
    ...(task.seriesId ? [] : [item('convert.open', t('menu.toEvent'), `data-from="task" ${idAttr(task.id)}`)]),
    item('menu.task', t('edit.moreActions'), idAttr(task.id)),
    item('task.delete', t('btn.delete'), idAttr(task.id), 'danger')]);
}
function eventActions(doc, e, { withEdit = false } = {}) {
  return menu([...(withEdit ? [item('edit.open', t('btn.edit'), `data-kind="event" ${idAttr(e.id)}`)] : []),
    ...repeatItem(doc, e, 'events'),
    ...(e.seriesId ? [] : [item('convert.open', t('menu.toTask'), `data-from="event" ${idAttr(e.id)}`)]),
    ...(withEdit ? [] : [item('menu.event', t('edit.moreActions'), idAttr(e.id))]),
    item('event.delete', t('btn.delete'), idAttr(e.id), 'danger')]);
}

function repeatSheet(doc, ctx, s) {
  const isEvent = s.coll === 'events';
  const r = find(isEvent ? doc.events : doc.tasks, s.id);
  if (!r || r.seriesId) return '';
  const start = isEvent ? r.start.slice(0, 10) : r.plan.kind === 'day' ? r.plan.date : ctx.today;
  const wd = isoWeekday(start);
  const on = t(`repeat.on.${wd}`);
  const opt = (v, label, extra = '') => `<label class="line ropt"><input type="radio" name="preset" value="${v}"${v === 'weekly' ? ' checked' : ''}${extra}> <span class="grow">${esc(label)}</span></label>`;
  return sheet(t('repeat.title'), `<p class="title">${esc(r.title)}</p>
    <form class="editform" data-form="repeat.save" data-coll="${esc(s.coll)}" ${idAttr(r.id)} autocomplete="off">
      ${opt('daily', t('repeat.daily'))}
      ${opt('weekly', t('repeat.weekly', { on }))}
      ${opt('days', t('repeat.days'))}
      <div class="ropt-sub">${weekdayChips([], { locked: wd, action: 'repeat.chip' })}
        <p class="muted small">${esc(t('repeat.daysHint', { day: weekdayShort(wd - 1) }))}</p></div>
      ${opt('biweekly', t('repeat.biweekly', { on }))}
      ${opt('monthly', t('repeat.monthly', { n: Number(start.slice(8)) }))}
      ${opt('yearly', t('repeat.yearly', { date: dayLong(start) }))}
      <label class="field"><span>${esc(t('repeat.until'))}</span><input type="date" name="until" min="${esc(start)}"></label>
      <p class="muted small">${esc(t('repeat.first', { day: { $day: start } }))} ${esc(t('repeat.more'))}</p>
      <div class="line"><button type="submit" class="primary">${esc(t('repeat.save'))}</button><button type="button" data-action="sheet.close">${esc(t('btn.cancel'))}</button></div>
    </form>`);
}

// «Удалить» on a task or event that belongs to a live rule (0.9.0): only this time, or this and all later ones.
function delRepeatSheet(doc, ctx, s) {
  const isEvent = s.coll === 'events';
  const r = find(isEvent ? doc.events : doc.tasks, s.id);
  const rule = r && r.seriesId && doc.series.find(x => x.id === r.seriesId && !x.deletedAt);
  if (!rule) return '';
  const from = r.occurrenceDate || (isEvent ? r.start.slice(0, 10) : r.plan.date);
  const first = !(isEvent ? doc.events : doc.tasks).some(x => x.seriesId === rule.id && !x.deletedAt && x.occurrenceDate && x.occurrenceDate < from);
  const a = `data-coll="${esc(s.coll)}" ${idAttr(r.id)}`;
  return sheet(t(isEvent ? 'delrep.titleEvent' : 'delrep.titleTask'), `<p class="title">${esc(r.title)}</p>
    <p class="muted small">${esc(formatDay(from))} · ${esc(ruleText(rule))}</p>
    <div class="menu">
      <button type="button" class="menuitem" data-action="delrep.one" ${a}><span class="grow">${esc(t('delrep.one'))}<br><span class="muted small">${esc(t('delrep.oneHint'))}</span></span></button>
      <button type="button" class="menuitem danger" data-action="delrep.following" ${a}><span class="grow">${esc(t(first ? 'delrep.all' : 'delrep.following'))}<br><span class="muted small">${esc(t(first ? 'delrep.allHint' : 'delrep.followingHint'))}</span></span></button>
    </div>
    <div class="line"><button type="button" data-action="sheet.close">${esc(t('btn.cancel'))}</button></div>`);
}

function taskMenu(doc, ctx, s) {
  const task = find(doc.tasks, s.id);
  if (!task) return '';
  const rows = s.part ? [item('review', t('review.keep'), `${idAttr(task.id)} data-choice="keep" data-part="${esc(s.part)}"`)] : [];
  rows.push(item('edit.open', t('btn.edit'), `data-kind="task" ${idAttr(task.id)}`), item('sheet.move', t('menu.move'), idAttr(task.id)),
    item('task.duplicate', t('menu.duplicate'), idAttr(task.id)), item('task.toWaiting', t('menu.toWaiting'), idAttr(task.id)));
  if (!task.seriesId) rows.push(item('repeat.open', t('repeat.btn'), `data-coll="tasks" ${idAttr(task.id)}`), item('convert.open', t('menu.toEvent'), `data-from="task" ${idAttr(task.id)}`));
  if (task.done && !task.seriesId) rows.push(keepItem('tasks', task));
  rows.push(item('task.delete', t('btn.delete'), idAttr(task.id), 'danger'));
  return sheet(task.title, menu(rows));
}

function eventMenu(doc, ctx, s) {
  const e = find(doc.events, s.id);
  if (!e) return '';
  return sheet(e.title, menu([item('event.open', t('menu.open'), idAttr(e.id)), item('edit.open', t('btn.edit'), `data-kind="event" ${idAttr(e.id)}`),
    ...(e.seriesId ? [] : [item('repeat.open', t('repeat.btn'), `data-coll="events" ${idAttr(e.id)}`)]),
    ...(e.seriesId ? [] : [item('convert.open', t('menu.toTask'), `data-from="event" ${idAttr(e.id)}`), keepItem('events', e)]), item('event.delete', t('btn.delete'), idAttr(e.id), 'danger')]));
}

function waitMenu(doc, ctx, s) {
  const w = find(doc.waiting, s.id);
  if (!w) return '';
  const rows = [item('edit.open', t('btn.edit'), `data-kind="waiting" ${idAttr(w.id)}`)];
  if (!w.resolved) {
    rows.push(item('wait.again', t('wait.checkAgain', { n: 3 }), `${idAttr(w.id)} data-days="3"`));
    rows.push(item('wait.toTask', t('wait.toTask'), idAttr(w.id)));
    rows.push(item('wait.resolve', t('wait.resolve'), idAttr(w.id)));
  } else rows.push(item('wait.reopen', t('wait.reopen'), idAttr(w.id)));
  rows.push(item('wait.delete', t('btn.delete'), idAttr(w.id), 'danger'));
  return sheet(w.title, menu(rows));
}

function seriesMenu(doc, ctx, s) {
  const r = find(doc.series, s.id);
  if (!r) return '';
  return sheet(r.title, menu([item('edit.open', t('btn.edit'), `data-kind="series" ${idAttr(r.id)}`),
    item('series.pause', t(r.paused ? 'recur.resume' : 'recur.pause'), `${idAttr(r.id)} data-paused="${r.paused ? '' : '1'}"`),
    item('series.delete', t('btn.delete'), idAttr(r.id), 'danger')]));
}

// ---------- moving a task ----------

function moveSheet(doc, ctx, s) {
  const task = find(doc.tasks, s.id);
  if (!task) return '';
  const id = esc(task.id);
  return sheet(t('menu.move'), `${menu([item('task.move', t('move.today'), `${idAttr(task.id)} data-kind="day"`),
    item('task.move', t('move.week'), `${idAttr(task.id)} data-kind="week"`), item('task.move', t('move.none'), `${idAttr(task.id)} data-kind="none"`)])}
    <form class="line" data-form="task.moveDate" data-id="${id}" autocomplete="off">
      <label class="field grow"><span>${esc(t('edit.date'))}</span><input type="date" name="date" value="${esc(task.plan.date || ctx.today)}" required></label>
      <button type="submit" class="primary">${esc(t('review.moveToDate'))}</button></form>
    <p class="muted small">${esc(t('edit.deadlineNote'))}</p>`);
}

function pickSheet(doc, ctx, s) {
  const task = find(doc.tasks, s.id);
  if (!task) return '';
  return sheet(t('tail.pick'), `<p class="title">${esc(task.title)}</p>
    <form class="line" data-form="review.date" data-id="${esc(task.id)}" data-part="${esc(s.part || 'am')}" autocomplete="off">
      <input type="date" name="date" value="${esc(ctx.today)}" required class="grow" aria-label="${esc(t('edit.date'))}">
      <button type="submit" class="primary">${esc(t('review.moveToDate'))}</button></form>`);
}

// ---------- editing ----------

function editSheet(doc, ctx, s) {
  let body = '', title = t('btn.edit');
  if (s.kind === 'task') {
    const task = find(doc.tasks, s.id);
    if (!task) return '';
    body = editTaskForm(task, { groups: groupsOn(doc) ? liveGroups(doc) : null }) + seriesNote(doc, task) + taskActions(doc, task);
  } else if (s.kind === 'event') {
    const e = find(doc.events, s.id);
    if (!e) return '';
    body = editEventForm(e) + eventActions(doc, e);
  } else if (s.kind === 'waiting') {
    const w = find(doc.waiting, s.id);
    if (!w) return '';
    body = `<form class="editform" data-form="waiting.edit" data-id="${esc(w.id)}" autocomplete="off">
      ${titleField(t('wait.what'), w.title)}
      <label class="field"><span>${esc(t('wait.from'))}</span><input name="from" value="${esc(w.from || '')}" list="wait-people"></label>${peopleList(doc)}
      <label class="field"><span>${esc(t('wait.followUp'))}</span><input type="date" name="followUp" value="${esc(w.followUp || '')}"></label>
      <label class="field"><span>${esc(t('wait.note'))}</span><input name="note" value="${esc(w.note || '')}"></label>
      <div class="line"><button type="submit" class="primary">${esc(t('btn.save'))}</button><button type="button" data-action="sheet.close">${esc(t('btn.cancel'))}</button></div></form>`;
  } else if (s.kind === 'series') {
    const r = find(doc.series, s.id);
    if (!r) return '';
    body = seriesEditForm(doc, r, ctx.today);
  } else if (s.kind === 'item') {
    const c = getContainer(doc, s.coll, s.list);
    const it = c && find(c.items, s.id);
    if (!c || !it) return '';
    body = `<form class="editform" data-form="item.edit" data-coll="${esc(s.coll)}" data-list="${esc(c.id)}" data-item="${esc(it.id)}" autocomplete="off">
      ${titleField(t('lists.itemPh'), it.title)}
      ${s.coll === 'lists' && c.kind === 'home' ? '' : categoryField(c, it.category)}
      <div class="line"><button type="submit" class="primary">${esc(t('btn.save'))}</button><button type="button" data-action="sheet.close">${esc(t('btn.cancel'))}</button>
        <button type="button" class="quiet danger-text" data-action="item.delete" data-coll="${esc(s.coll)}" data-list="${esc(c.id)}" data-id="${esc(it.id)}">${esc(t('btn.delete'))}</button></div></form>`;
  } else return '';
  return sheet(title, body);
}

function categoryField(c, value = '') {
  const dl = `cats-${esc(c.id)}`;
  return `<label class="field"><span>${esc(t('lists.categoryPh'))}</span><input name="category" list="${dl}" value="${esc(value || '')}" autocomplete="off">
    <datalist id="${dl}">${categoriesOf(c).map(x => `<option value="${esc(x)}"></option>`).join('')}</datalist></label>`;
}

// ---------- an event: details and its preparation list ----------

function prepBlock(e) {
  const items = Array.isArray(e.prep) ? e.prep.filter(alive) : null;
  if (items === null) return `<button type="button" class="linkrow" data-action="prep.create" ${idAttr(e.id)}><span class="grow">${esc(t('prep.add'))}</span>${ICONS.plus}</button>`;
  const done = items.filter(i => i.done).length;
  const rows = doneLast(items).map(i => `<div class="row prow${i.done ? ' is-done' : ''}">
      <input type="checkbox" data-action="prep.toggle" data-event="${esc(e.id)}" data-id="${esc(i.id)}" ${i.done ? 'checked' : ''} aria-label="${esc(t('aria.done'))}">
      <div class="grow ttext" data-action="prep.edit" data-event="${esc(e.id)}" data-id="${esc(i.id)}" role="button" tabindex="0"><div class="title">${esc(i.title)}</div></div></div>`).join('');
  const form = `<form class="line" data-form="prep.add" data-event="${esc(e.id)}" autocomplete="off">
      <input name="title" required placeholder="${esc(t('prep.itemPh'))}" class="grow" aria-label="${esc(t('prep.itemPh'))}"><button type="submit">${esc(t('btn.add'))}</button></form>`;
  return foldBlock('prep', t('prep.title'), rows + form, { count: items.length ? `${done}/${items.length}` : null });
}

function eventSheet(doc, ctx, s) {
  const e = find(doc.events, s.id);
  if (!e) return '';
  const day = e.start.slice(0, 10);
  const when = `${weekdayLong(isoWeekday(day) - 1)}, ${dayLong(day)} · ${e.start.slice(11)}${e.end ? ' – ' + (e.end.slice(0, 10) === day ? e.end.slice(11) : formatDay(e.end.slice(0, 10)) + ' ' + e.end.slice(11)) : ''}`;
  return sheet(e.title, `<p class="muted">${esc(when)}</p>${seriesNote(doc, e)}${prepBlock(e)}
    ${eventActions(doc, e, { withEdit: true })}`);
}

function prepEditSheet(doc, ctx, s) {
  const e = find(doc.events, s.event);
  const it = e && find(e.prep, s.id);
  if (!it) return '';
  return sheet(t('prep.edit'), `<form class="editform" data-form="prep.edit" data-event="${esc(e.id)}" data-id="${esc(it.id)}" autocomplete="off">
    ${titleField(t('lists.itemPh'), it.title)}
    <div class="line"><button type="submit" class="primary">${esc(t('btn.save'))}</button><button type="button" data-action="prep.back" data-event="${esc(e.id)}">${esc(t('btn.cancel'))}</button>
      <button type="button" class="quiet danger-text" data-action="prep.delete" data-event="${esc(e.id)}" data-id="${esc(it.id)}">${esc(t('btn.delete'))}</button></div></form>`);
}

// ---------- task ↔ event ----------

const LOSS_TEXT = { deadline: 'conv.loss.deadline', done: 'conv.loss.done', review: 'conv.loss.review', project: 'conv.loss.project', prep: 'conv.loss.prep', end: 'conv.loss.end', repeat: 'conv.loss.repeat', alerts: 'conv.loss.alerts', reminder: 'conv.loss.reminder' };

function convertSheet(doc, ctx, s) {
  if (s.from === 'task') {
    const task = find(doc.tasks, s.id);
    if (!task || task.seriesId) return '';
    const losses = taskConversionLosses(task);
    const day = task.plan.kind === 'day' ? task.plan.date : (ctx.ui.cal && ctx.ui.cal.sel) || ctx.today;
    return sheet(t('menu.toEvent'), `<p class="title">${esc(task.title)}</p>
      <form data-form="convert.go" data-from="task" data-id="${esc(task.id)}" data-confirmed="${losses.length ? '1' : ''}" autocomplete="off">
        ${task.plan.kind === 'day' ? '' : `<label class="field"><span>${esc(t('edit.date'))}</span><input type="date" name="date" value="${esc(day)}" required></label>`}
        <label class="field"><span>${esc(t('edit.time'))}</span><input type="time" name="time" value="${esc(task.time || '')}" required></label>
        ${lossBlock(losses)}
        <div class="line"><button type="submit" class="primary${losses.length ? ' danger' : ''}">${esc(t(losses.length ? 'conv.confirm' : 'conv.go'))}</button>
          <button type="button" data-action="sheet.close">${esc(t('btn.cancel'))}</button></div></form>`);
  }
  const e = find(doc.events, s.id);
  if (!e || e.seriesId) return ''; // one time out of a repeating event does not become a task (0.9.0: no button for it)
  const losses = eventConversionLosses(e);
  return sheet(t('menu.toTask'), `<p class="title">${esc(e.title)}</p>
    <form data-form="convert.go" data-from="event" data-id="${esc(e.id)}" data-confirmed="${losses.length ? '1' : ''}" autocomplete="off">
      <p class="muted small">${esc(t('conv.eventToTask', { day: { $day: e.start.slice(0, 10) }, time: e.start.slice(11) }))}</p>
      ${lossBlock(losses)}
      <div class="line"><button type="submit" class="primary${losses.length ? ' danger' : ''}">${esc(t(losses.length ? 'conv.confirm' : 'conv.go'))}</button>
        <button type="button" data-action="sheet.close">${esc(t('btn.cancel'))}</button></div></form>`);
}

function lossBlock(losses) {
  if (!losses.length) return `<p class="muted small">${esc(t('conv.safe'))}</p>`;
  return `<div class="banner warn"><b>${esc(t('conv.lossTitle'))}</b><ul>${losses.map(l => `<li>${esc(t(LOSS_TEXT[l]))}</li>`).join('')}</ul>
    <span class="small">${esc(t('conv.restorable'))}</span></div>`;
}

// ---------- creating things ----------

// 0.9.3: names already used, offered while typing «от кого», so one person is always written the same way.
function peopleList(doc) {
  const names = waitingPeople(doc);
  return names.length ? `<datalist id="wait-people">${names.map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>` : '';
}

function waitAddSheet(doc) {
  return sheet(t('wait.add'), `<form data-form="wait.add" autocomplete="off">
    ${titleField(t('wait.what'), '', 'data-focus')}
    <label class="field"><span>${esc(t('wait.from'))}</span><input name="from" list="wait-people"></label>${peopleList(doc)}
    <label class="field"><span>${esc(t('wait.followUp'))}</span><input type="date" name="followUp"></label>
    <div class="line"><button type="submit" class="primary">${esc(t('btn.add'))}</button></div></form>`);
}

function newListSheet(doc) {
  const tpls = listTemplates(doc, ctxLang());
  const missing = missingBuiltins(doc);
  return sheet(t('lists.new'), `<form class="line" data-form="list.add" autocomplete="off">
      <input name="name" required data-focus placeholder="${esc(t('lists.namePh'))}" class="grow" aria-label="${esc(t('lists.namePh'))}"><button type="submit" class="primary">${esc(t('lists.blank'))}</button></form>
    <h3 class="sub">${esc(t('lists.fromTemplate'))}</h3>
    ${tpls.length ? menu(tpls.map(x => item('tpl.use', x.name, idAttr(x.id)))) : `<p class="muted">${esc(t('lists.noTemplates'))}</p>`}
    ${missing.length ? `<div class="line"><button type="button" class="quiet" data-action="tpl.restoreBuiltin" data-bases="${esc(missing.join(','))}">${esc(t('lists.restoreBuiltin'))}</button></div>` : ''}
    ${menu([item('tpl.manage', t('lists.manageTemplates'))])}`);
}
const ctxLang = () => getLang();

function newTemplateSheet() {
  return sheet(t('lists.newTemplate'), `<form class="line" data-form="tpl.add" autocomplete="off">
    <input name="name" required data-focus placeholder="${esc(t('lists.templateNamePh'))}" class="grow" aria-label="${esc(t('lists.templateNamePh'))}"><button type="submit" class="primary">${esc(t('btn.create'))}</button></form>`);
}

function addItemsSheet(doc, ctx, s) {
  const c = getContainer(doc, s.coll, s.list);
  if (!c) return '';
  const cats = categoriesOf(c);
  const catSel = cats.length ? `<label class="field"><span>${esc(t('lists.categoryPh'))}</span><select name="category"><option value="">${esc(t('lists.noCategory'))}</option>
      ${cats.map(x => `<option value="${esc(x)}"${s.category === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>` : '';
  return sheet(t('lists.addItem'), `<form data-form="items.add" data-coll="${esc(s.coll)}" data-list="${esc(c.id)}" autocomplete="off">
    <textarea name="text" rows="4" data-focus placeholder="${esc(t('lists.itemsPh'))}" aria-label="${esc(t('lists.addItem'))}">${esc(s.text || '')}</textarea>
    ${catSel}
    <div class="line"><button type="submit" class="primary">${esc(t('btn.add'))}</button></div></form>`, 'sheet-quick');
}

function addHomeSheet(doc, ctx, s) {
  return sheet(t('lists.addItem'), `<form data-form="home.add" autocomplete="off">
    <textarea name="text" rows="4" data-focus placeholder="${esc(t('lists.homePh'))}" aria-label="${esc(t('lists.addItem'))}">${esc(s.text || '')}</textarea>
    <div class="line"><button type="submit" class="primary">${esc(t('btn.add'))}</button></div></form>`, 'sheet-quick');
}

function stockSheet(doc, ctx, s) {
  const h = doc.lists.find(l => l.kind === 'home' && alive(l));
  const it = h && find(h.items, s.id);
  if (!it) return '';
  const cur = stockOf(it);
  const btns = STOCK_ORDER.map(k => `<button type="button" class="stockbtn${cur === k ? ' on' : ''}" data-action="stock.set" data-id="${esc(it.id)}" data-stock="${k}" aria-pressed="${cur === k}">${esc(t('stock.' + k))}</button>`).join('');
  return sheet(it.title, `<div class="stockrow">${btns}</div>
    <form class="editform" data-form="item.edit" data-coll="lists" data-list="${esc(h.id)}" data-item="${esc(it.id)}" autocomplete="off">
      ${titleField(t('lists.itemPh'), it.title)}
      <div class="line"><button type="submit">${esc(t('btn.save'))}</button>
        <button type="button" class="quiet danger-text" data-action="item.delete" data-coll="lists" data-list="${esc(h.id)}" data-id="${esc(it.id)}">${esc(t('btn.delete'))}</button></div></form>`);
}

// ---------- list management («···» inside a list) ----------

function containerOf(doc, s) { return getContainer(doc, s.coll, s.id); }

function listMenu(doc, ctx, s) {
  let c = containerOf(doc, s);
  if (!c) return '';
  const a = `data-coll="${esc(s.coll)}" ${idAttr(c.id)}`;
  const rows = [item('sheet.rename', t('lists.renameList'), a), item('sheet.cats', t('lists.categories'), a)];
  if (s.coll === 'lists') rows.push(item('list.saveTemplate', t('lists.saveAsTemplate'), idAttr(c.id)), keepItem('lists', c));
  rows.push(item(s.coll === 'lists' ? 'list.delete' : 'tpl.delete', t('btn.delete'), idAttr(c.id), 'danger'));
  return sheet(c.name, menu(rows));
}

function renameSheet(doc, ctx, s) {
  const c = containerOf(doc, s);
  if (!c) return '';
  return sheet(t('lists.renameList'), `<form class="line" data-form="${s.coll === 'lists' ? 'list.rename' : 'tpl.rename'}" data-list="${esc(c.id)}" autocomplete="off">
    <input name="name" value="${esc(c.name)}" required class="grow" aria-label="${esc(t('lists.rename'))}"><button type="submit" class="primary">${esc(t('btn.save'))}</button></form>`);
}

function catsSheet(doc, ctx, s) {
  const c = containerOf(doc, s);
  if (!c) return '';
  const a = n => `data-coll="${esc(s.coll)}" data-list="${esc(c.id)}" data-name="${esc(n)}"`;
  const rows = categoriesOf(c).map(n => s.renaming === n
    ? `<form class="row line" data-form="cat.rename" data-coll="${esc(s.coll)}" data-list="${esc(c.id)}" data-name="${esc(n)}" autocomplete="off">
        <input name="name" value="${esc(n)}" required class="grow" aria-label="${esc(t('lists.rename'))}"><button type="submit" class="primary">${esc(t('btn.save'))}</button></form>`
    : `<div class="row"><div class="grow title">${esc(n)}</div>
        <button type="button" class="quiet" data-action="cat.renameOpen" ${a(n)}>${esc(t('lists.renameCategory'))}</button>
        <button type="button" class="quiet" data-action="cat.remove" ${a(n)}>${esc(t('lists.removeCategory'))}</button></div>`).join('');
  return sheet(t('lists.categories'), `${rows || `<p class="muted">${esc(t('lists.noCategories'))}</p>`}
    <form class="line" data-form="cat.add" data-coll="${esc(s.coll)}" data-list="${esc(c.id)}" autocomplete="off">
      <input name="name" required placeholder="${esc(t('lists.categoryNamePh'))}" class="grow" aria-label="${esc(t('lists.categoryNamePh'))}"><button type="submit">${esc(t('lists.addCategory'))}</button></form>`);
}

function tplMenu(doc, ctx, s) {
  const tpl = listTemplates(doc, ctxLang()).find(x => x.id === s.id);
  if (!tpl) return '';
  return sheet(tpl.name, menu([item('tpl.use', t('lists.useTemplate', { name: tpl.name }), idAttr(tpl.id)), item('tpl.edit', t('lists.editTemplate'), idAttr(tpl.id)),
    item('tpl.delete', t('btn.delete'), idAttr(tpl.id), 'danger')]));
}

// ---------- task groups (0.10.0) ----------
const findGroup = (doc, id) => liveGroups(doc).find(g => g.id === id) || null;

function groupNewSheet() {
  return sheet(t('groups.add'), `<form data-form="group.add" autocomplete="off">
    ${titleField(t('groups.newName'), '', `data-focus placeholder="${esc(t('groups.namePh'))}"`)}
    <button type="submit" class="primary wide">${esc(t('btn.create'))}</button></form>`);
}
function groupAddSheet(doc, ctx, s) {
  const g = findGroup(doc, s.id);
  if (!g) return '';
  return sheet(g.title, `<form data-form="group.addTasks" data-id="${esc(g.id)}" autocomplete="off">
    <textarea name="text" rows="4" data-focus placeholder="${esc(t('tasks.noDatePh'))}" aria-label="${esc(t('groups.addTask'))}">${esc(s.text || '')}</textarea>
    <div class="line"><button type="submit" class="primary">${esc(t('btn.add'))}</button></div></form>`, 'sheet-quick');
}
function groupMenu(doc, ctx, s) {
  const g = findGroup(doc, s.id);
  if (!g) return '';
  if (s.renaming) {
    return sheet(t('groups.rename'), `<form data-form="group.rename" data-id="${esc(g.id)}" autocomplete="off">
      ${titleField(t('groups.field'), g.title, 'data-focus')}<button type="submit" class="primary wide">${esc(t('btn.save'))}</button></form>`);
  }
  return sheet(g.title, menu([item('group.renameOpen', t('groups.rename'), idAttr(g.id)), item('group.delete', t('groups.delete'), idAttr(g.id), 'danger')]));
}

function noDateSheet(doc, ctx, s) {
  return sheet(t('tasks.noDateAdd'), `<form data-form="nodate.add" autocomplete="off">
    <textarea name="text" rows="4" data-focus placeholder="${esc(t('tasks.noDatePh'))}" aria-label="${esc(t('tasks.noDateAdd'))}">${esc(s.text || '')}</textarea>
    <div class="line"><button type="submit" class="primary">${esc(t('btn.add'))}</button></div></form>`, 'sheet-quick');
}

function cleanConfirmSheet(doc, ctx, s) {
  const body = ctx.ui.cleanup ? confirmBody(doc, ctx, s) : null;
  return body ? sheet(t('cleanup.confirmTitle'), body) : '';
}

function searchSheet(doc, ctx, s) {
  return sheet(t('search.title'), searchBody(doc, s), 'sheet-tall');
}

function seriesNewSheet(doc, ctx) {
  return sheet(t('recur.add'), `<form data-form="series.add" autocomplete="off">
    ${titleField(t('recur.name'), '', 'data-focus')}
    ${ruleFields(null, ctx.today, { withKind: true })}
    <div class="line"><button type="submit" class="primary">${esc(t('recur.add'))}</button></div></form>`);
}

// ---------- goals (0.7.0) ----------

function goalSheet(fn, titleOf) {
  return (doc, ctx, s) => {
    const g = findGoal(doc, s.id);
    return g ? sheet(titleOf(g), fn(g), 'sheet-quick') : '';
  };
}
const newGoalSheet = () => sheet(t('goals.new'), newGoalBody(), 'sheet-quick');
const addStepsSheet = goalSheet(addStepsBody, () => t('goals.addSteps'));
const goalNoteSheet = goalSheet(noteBody, () => t('goals.note'));
const goalRenameSheet = goalSheet(renameBody, () => t('goals.rename'));
function goalMenu(doc, ctx, s) {
  const g = findGoal(doc, s.id);
  return g ? sheet(g.title, menu(goalMenuItems(g, item))) : '';
}
function stepSheet(doc, ctx, s) {
  const g = findGoal(doc, s.goal);
  const x = g && find(g.steps, s.id);
  return x ? sheet(g.title, stepBody(g, x)) : ''; // the goal's name on top: which chain this step belongs to
}

// 0.9.3: a question asked by the app itself (instead of the phone's confirm() window, which iOS may not show).
function confirmSheet(doc, ctx, s) {
  return sheet(s.title || t('ask.title'), `<p class="asktext">${esc(s.text)}</p>
    <button type="button" class="${s.danger ? 'danger' : 'primary'} wide" data-action="confirm.ok">${esc(s.ok)}</button>
    <button type="button" class="wide" data-action="confirm.cancel">${esc(t('btn.cancel'))}</button>`, 'sheet-ask');
}

const SHEETS = {
  confirm: confirmSheet, groupnew: groupNewSheet, groupadd: groupAddSheet, groupmenu: groupMenu,
  repeat: repeatSheet, delrepeat: delRepeatSheet,
  newgoal: newGoalSheet, addsteps: addStepsSheet, goalnote: goalNoteSheet, goalrename: goalRenameSheet, goalmenu: goalMenu, stepedit: stepSheet,
  appmenu: appMenu, quick: quickSheet, taskmenu: taskMenu, eventmenu: eventMenu, waitmenu: waitMenu, seriesmenu: seriesMenu,
  move: moveSheet, pick: pickSheet, edit: editSheet, event: eventSheet, prepedit: prepEditSheet, convert: convertSheet,
  waitadd: waitAddSheet, newlist: newListSheet, newtpl: newTemplateSheet, additems: addItemsSheet, addhome: addHomeSheet,
  seriesnew: seriesNewSheet, search: searchSheet, cleanconfirm: cleanConfirmSheet, nodate: noDateSheet, stock: stockSheet, listmenu: listMenu, rename: renameSheet, cats: catsSheet, tplmenu: tplMenu
};

export function renderSheet(doc, ctx) {
  const s = ctx.ui.sheet;
  if (!s || !SHEETS[s.type]) return '';
  return SHEETS[s.type](doc, ctx, s) || '';
}
