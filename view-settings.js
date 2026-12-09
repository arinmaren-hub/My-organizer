// «Настройки» screen: interface language and appearance.
// (Step B of 0.3.0 adds «Мой день»; the Evening Preview settings come later.)

import { esc } from './util.js';
import { t, LANGS, LANG_NAMES } from './i18n.js';
import { groupsOn } from './selectors.js';

const APPEARANCE = [
  ['light', 'set.light', 'set.lightHint'],
  ['dark', 'set.dark', 'set.darkHint'],
  ['system', 'set.system', 'set.systemHint']
];


function choice(action, value, current, label, hint) {
  const on = current === value;
  return `
    <button type="button" class="choice${on ? ' active' : ''}" data-action="${action}" data-mode="${value}" aria-pressed="${on}">
      <span>${esc(label)}${on ? ' ✓' : ''}</span>
      ${hint ? `<span class="muted small">${esc(hint)}</span>` : ''}
    </button>`;
}

export function languageChoices(current) {
  return `<div class="choices" role="group" aria-label="${esc(t('set.language'))}">
    ${LANGS.map(code => choice('language.set', code, current, LANG_NAMES[code], '')).join('')}
  </div>`;
}

function daySection(day) {
  const time = (name, label, value) => `
    <label class="field"><span>${esc(label)}</span>
      <input type="time" name="${name}" value="${esc(value || '')}"></label>`;
  return `
    <section class="card">
      <h2>${esc(t('day.title'))}</h2>
      <form data-form="day.save" autocomplete="off">
        ${time('wake', t('day.wake'), day.wake)}
        ${time('bed', t('day.bed'), day.bed)}
        ${time('cutoff', t('day.cutoff'), day.cutoff)}
        <p class="muted small">${esc(t('day.cutoffHint'))}</p>
        <div class="line">
          <button type="button" data-action="day.suggest">${esc(t('day.suggest'))}</button>
          <button type="submit" class="primary">${esc(t('day.save'))}</button>
        </div>
        <p class="muted small">${esc(t('day.note'))}</p>
      </form>
    </section>`;
}

function eveningSection(ep) {
  return `
    <section class="card">
      <h2>${esc(t('evening.settingsTitle'))}</h2>
      <form data-form="evening.save" autocomplete="off">
        <label class="line"><input type="checkbox" name="enabled" ${ep.enabled ? 'checked' : ''}> <span>${esc(t('evening.enable'))}</span></label>
        <label class="field"><span>${esc(t('evening.time'))}</span><input type="time" name="time" value="${esc(ep.time)}" required></label>
        <p class="muted small">${esc(t('evening.settingsNote'))}</p>
        <div class="line"><button type="submit" class="primary">${esc(t('day.save'))}</button></div>
      </form>
    </section>`;
}

// 0.10.2: how «Новые дела» starts — on today (default) or without a date. Kept on this device only.
function quickSection(ctx) {
  const none = !!(ctx.store && ctx.store.device().quickStart === 'none');
  return `
    <section class="card">
      <h2>${esc(t('set.quickTitle'))}</h2>
      <label class="line"><input type="checkbox" data-action="quick.start" ${none ? 'checked' : ''}> <span>${esc(t('set.quickNone'))}</span></label>
      <p class="muted small">${esc(t('set.quickHint'))}</p>
    </section>`;
}

// 0.10.0: task groups, an optional feature (off until switched on here).
function groupsSection(doc) {
  return `
    <section class="card">
      <h2>${esc(t('groups.title'))}</h2>
      <label class="line"><input type="checkbox" data-action="groups.toggle" ${groupsOn(doc) ? 'checked' : ''}> <span>${esc(t('groups.enable'))}</span></label>
      <p class="muted small">${esc(t('groups.hint'))}</p>
    </section>`;
}

export function renderSettings(doc, ctx) {
  return `
    ${daySection(doc.settings.day)}
    ${eveningSection(doc.settings.eveningPreview)}
    ${quickSection(ctx)}
    ${groupsSection(doc)}
    <section class="card">
      <h2>${esc(t('set.language'))}</h2>
      ${languageChoices(ctx.language)}
      <p class="muted small">${esc(t('set.languageNote'))}</p>
    </section>
    <section class="card">
      <h2>${esc(t('set.appearance'))}</h2>
      <div class="choices" role="group" aria-label="${esc(t('set.appearance'))}">
        ${APPEARANCE.map(([mode, label, hint]) => choice('appearance.set', mode, ctx.appearance, t(label), t(hint))).join('')}
      </div>
      <p class="muted small">${esc(t('set.appearanceNote'))}</p>
    </section>`;
}
