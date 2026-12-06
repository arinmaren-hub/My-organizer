// Small pieces of HTML shared by several screens. Every dynamic value goes
// through esc(); every interface text comes from i18n.js. Buttons carry
// data-action / data-id; app.js handles them.
//
// Interface rule (0.5.0): a task/event row shows only what is needed to read it — a round checkbox, the title
// and a small date/time line. A tap opens the edit sheet; a long press (or right click) opens the actions menu
// (app.js); the edit sheet also has an «Действия» button. Everything else is behind «+».

import { esc } from './util.js';
import { t, formatDay } from './i18n.js';
import { ICONS } from './icons.js';
import { weekKey } from './dates.js';

// 0.9.3: the name of a record takes the whole width and wraps, so a long name is seen in full while it is
// edited (it used to be a narrow box next to its label). Enter saves the form; a name never gets a line break
// (app.js joins pasted lines with a space and grows the box with its text).
export const titleField = (label, value = '', attrs = '') =>
  `<label class="field wide"><span>${esc(label)}</span><textarea name="title" rows="1" required data-title enterkeyhint="done" autocapitalize="sentences"${attrs ? ' ' + attrs : ''}>${esc(value)}</textarea></label>`;

export const empty = (text = t('empty')) => `<p class="muted empty">${esc(text)}</p>`;

// Set by app.js before each draw: { today } (the planning day).
export const uiState = { today: null, fold: {} };

export function planLabel(task) {
  if (task.plan.kind === 'day') return formatDay(task.plan.date);
  if (task.plan.kind === 'week') return t('plan.week', { day: { $day: task.plan.date } });
  return t('plan.none');
}

// An unfinished task whose day (or week) is over is a «tail».
export const isTail = (task, today) => !task.done && ((task.plan.kind === 'day' && task.plan.date < today) || (task.plan.kind === 'week' && task.plan.date < weekKey(today)));

export const moreButton = (action, id, label = t('aria.more'), extra = '') =>
  `<button type="button" class="more" data-action="${action}" data-id="${esc(id)}"${extra} aria-label="${esc(label)}">${ICONS.more}</button>`;

// opts: plan (show the date), note (extra text), swipe (indentation by swipe is allowed)
export function taskRow(task, opts = {}) {
  const id = esc(task.id);
  const meta = [];
  if (opts.plan) meta.push(planLabel(task));
  if (task.time) meta.push(task.time);
  if (task.deadline) meta.push(t('task.deadline', { day: { $day: task.deadline } }));
  if (opts.note) meta.push(opts.note);
  const indented = task.indent && !isTail(task, uiState.today);
  // 0.10.0: unfinished tasks of one day / one section can be moved by holding them (opts.drag names the group)
  const drag = opts.drag && !task.done ? ` data-drag="tasks|${esc(opts.drag)}"` : '';
  return `
    <div class="row trow${task.done ? ' is-done' : ''}${indented ? ' indent' : ''}" data-id="${id}"${opts.swipe === false ? '' : ' data-swipe="1"'}${drag}>
      <input type="checkbox" data-action="task.toggle" data-id="${id}" ${task.done ? 'checked' : ''} aria-label="${esc(t('aria.done'))}">
      <div class="grow ttext" data-action="task.open" data-id="${id}" role="button" tabindex="0">
        <div class="title">${esc(task.title)}</div>${meta.length ? `<div class="meta">${esc(meta.join(' · '))}</div>` : ''}
      </div>
    </div>`;
}

export function taskList(tasks, opts) {
  return tasks.length ? tasks.map(task => taskRow(task, opts)).join('') : '';
}

// A tail awaiting a decision: «Сегодня», «Завтра», «Выбрать дату», «Готово»; nothing else is offered
// on the row (the rest is in «···»). Not touching it leaves it where it is.
export function tailRow(task, { part = 'am', note = '' } = {}) {
  const id = esc(task.id);
  const b = (choice, label, cls = '') => `<button type="button"${cls ? ` class="${cls}"` : ''} data-action="review" data-id="${id}" data-choice="${choice}" data-part="${part}">${esc(label)}</button>`;
  const meta = [planLabel(task)];
  if (task.time) meta.push(task.time);
  if (task.deadline) meta.push(t('task.deadline', { day: { $day: task.deadline } }));
  if (note) meta.push(note);
  return `
    <div class="row tailrow" data-id="${id}">
      <div class="grow">
        <div class="ttext" data-action="task.open" data-id="${id}" role="button" tabindex="0"><div class="title">${esc(task.title)}</div><div class="meta">${esc(meta.join(' · '))}</div></div>
        <div class="moves">${part === 'am' ? b('today', t('move.today')) : ''}${b('tomorrow', t('tail.tomorrow'))}
          <button type="button" data-action="tail.pick" data-id="${id}" data-part="${part}">${esc(t('tail.pick'))}</button>${b('done', t('tail.done'))}</div>
      </div>
    </div>`;
}

// An event line: time (or date and time), title, the count of its preparation list, and «···».
export function eventRow(e, label) {
  const id = esc(e.id);
  const prep = Array.isArray(e.prep) ? e.prep.filter(i => !i.deletedAt) : [];
  const count = prep.length ? ` <span class="meta">${esc(t('prep.count', { done: prep.filter(i => i.done).length, total: prep.length }))}</span>` : '';
  return `
    <div class="row erow" data-id="${id}">
      <div class="grow ttext" data-action="event.open" data-id="${id}" role="button" tabindex="0">
        <span class="etime">${esc(label)}</span> <span class="title">${esc(e.title)}</span>${count}
      </div>
    </div>`;
}

// ---------- forms shown inside sheets ----------

// opts.groups (0.10.0): the live groups when the feature is on; the form then has «Группа».
export function editTaskForm(task, opts = {}) {
  const id = esc(task.id);
  const groups = opts.groups || null;
  const cur = groups && groups.some(g => g.id === task.groupId) ? task.groupId : '';
  const gopt = (v, label) => `<option value="${esc(v)}"${cur === v ? ' selected' : ''}>${esc(label)}</option>`;
  const groupField = groups ? `
      <label class="field"><span>${esc(t('groups.field'))}</span>
        <select name="group" data-action="edit.group" aria-label="${esc(t('groups.field'))}">${gopt('', t('groups.none'))}${groups.map(g => gopt(g.id, g.title)).join('')}${gopt('+', t('groups.new'))}</select></label>
      <label class="field" data-newgroup hidden><span>${esc(t('groups.newName'))}</span><input name="newGroup" placeholder="${esc(t('groups.namePh'))}"></label>` : '';
  const kind = task.plan.kind;
  const opt = (v, key) => `<option value="${v}"${kind === v ? ' selected' : ''}>${esc(t(key))}</option>`;
  return `
    <form class="editform" data-form="task.edit" data-id="${id}" autocomplete="off">
      ${titleField(t('edit.title'), task.title)}
      <label class="field"><span>${esc(t('edit.when'))}</span>
        <select name="kind" data-action="edit.kind" aria-label="${esc(t('edit.when'))}">${opt('none', 'quick.kind.none')}${opt('day', 'quick.kind.day')}${opt('week', 'quick.kind.week')}</select></label>
      <label class="field" data-show="day week"${kind === 'none' ? ' hidden' : ''}><span>${esc(t('edit.date'))}</span><input type="date" name="date" value="${esc(task.plan.date || uiState.today || '')}"></label>
      <label class="field" data-show="day"${kind === 'day' ? '' : ' hidden'}><span>${esc(t('edit.time'))}</span><input type="time" name="time" value="${esc(task.time || '')}"></label>
      <label class="field"><span>${esc(t('edit.deadline'))}</span><input type="date" name="deadline" value="${esc(task.deadline || '')}"></label>
      <p class="muted small">${esc(t('edit.deadlineNote'))}</p>${groupField}
      <button type="submit" class="primary wide">${esc(t('btn.save'))}</button>
    </form>`;
}

export function editEventForm(e) {
  const id = esc(e.id);
  return `
    <form class="editform" data-form="event.edit" data-id="${id}" autocomplete="off">
      ${titleField(t('edit.title'), e.title)}
      <label class="field"><span>${esc(t('edit.start'))}</span><input type="datetime-local" name="start" value="${esc(e.start)}" required></label>
      <label class="field"><span>${esc(t('edit.end'))}</span><input type="datetime-local" name="end" value="${esc(e.end || '')}"></label>
      <button type="submit" class="primary wide">${esc(t('btn.save'))}</button>
    </form>`;
}

// A section that can be folded: a header button with a count, and a body that is shown only when open.
// `fold` state lives in uiState.fold (kept while the app is open).
export function foldBlock(key, label, body, { count = null, defaultOpen = false, cls = '' } = {}) {
  const open = key in uiState.fold ? !!uiState.fold[key] : defaultOpen;
  const k = esc(key);
  return `<section class="fold${cls ? ' ' + cls : ''}" data-fold="${k}">
    <button type="button" class="foldhead" data-action="fold" data-key="${k}" aria-expanded="${open}">
      <span class="grow">${esc(label)}${count !== null ? ` <span class="count">${esc(count)}</span>` : ''}</span><span class="chev${open ? ' open' : ''}">${ICONS.chevron}</span></button>
    <div class="foldbody"${open ? '' : ' hidden'}>${body}</div></section>`;
}

export function bar(percent) {
  const p = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
  return `<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><div style="width:${p}%"></div></div>`;
}
