import os
"""Browser tests for 0.10.0 (moving tasks by holding them; task groups, an optional feature) — Russian only (headless Chromium, iPhone-sized screen).
Usage: python3 e2e-v10-test.py <app_folder> <output_folder>
Runs every flow twice (Russian, English); a contrast and layout audit runs in both
languages and both themes. The clock of the page is fixed, so dates are exact.
Prints one line per check and saves e2e-v9-results.json."""
import functools, http.server, json, os, shutil, socketserver, sys, threading, traceback
from playwright.sync_api import sync_playwright

# 0.9.3: the app asks its questions in its own sheet instead of the browser's confirm() window (iOS may not
# show that window). Like the dialog handler before, this test helper answers every question «yes» (or «no»
# for texts listed with ask_dismiss) and records its text, so the older flows run unchanged. Tests of the
# sheet itself set window.__askManual = true and press its buttons.
ASK_SHIM = """(() => {
  const S = window.sessionStorage;
  const get = k => { try { return JSON.parse(S.getItem(k) || '[]'); } catch (e) { return []; } };
  const put = (k, v) => { try { S.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
  const answer = () => {
    if (window.__askManual) return;
    const ok = document.querySelector('#sheet-root [data-action="confirm.ok"]');
    if (!ok || ok.__answered) return;
    ok.__answered = true;
    const box = document.querySelector('#sheet-root .asktext');
    const text = box ? box.textContent : '';
    put('__asked', get('__asked').concat([text]));
    const rules = get('__askDismiss');
    const i = rules.findIndex(r => text.includes(r.has));
    if (i >= 0 && rules[i].once) { rules.splice(i, 1); put('__askDismiss', rules); }
    (i >= 0 ? document.querySelector('#sheet-root [data-action="confirm.cancel"]') : ok).click();
  };
  new MutationObserver(answer).observe(document, { childList: true, subtree: true });
})();"""
def asked(page):
    try: return page.evaluate("JSON.parse(sessionStorage.getItem('__asked') || '[]')")
    except Exception: return []
def ask_dismiss(page, *texts, once=False):
    page.evaluate("r => sessionStorage.setItem('__askDismiss', JSON.stringify(r))", [{'has': x, 'once': once} for x in texts])

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
SITE = os.path.join(OUT, 'site')
shutil.rmtree(SITE, ignore_errors=True)
shutil.copytree(SRC, SITE)
SHOTS = os.path.join(OUT, 'shots'); os.makedirs(SHOTS, exist_ok=True)

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
Handler.extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.webmanifest': 'application/manifest+json'}
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Handler, directory=SITE))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

results = []
def check(name, cond, detail=''):
    results.append((name, bool(cond), detail))

NOWISO = '2026-10-01T10:00:00.000Z'
def task(i, title, kind='none', date=None, **kw):
    t = {"id": i, "title": title, "plan": {"kind": kind, "date": date}, "time": None, "reminder": None, "deadline": None, "projectId": None,
         "done": False, "completedAt": None, "review": None, "seriesId": None, "occurrenceDate": None, "skipped": False, "doneDay": None,
         "createdAt": NOWISO, "updatedAt": NOWISO, "deletedAt": None}
    t.update(kw); return t
def event(i, title, start):
    return {"id": i, "title": title, "start": start, "end": None, "allDay": False, "repeat": None, "alerts": [], "createdAt": NOWISO, "updatedAt": NOWISO, "deletedAt": None}
def doc4(tasks=(), events=(), cutoff='00:00', evening=None, **extra):
    d = {"schemaVersion": 4, "dataId": "e2e-org", "createdAt": NOWISO, "updatedAt": NOWISO, "tasks": list(tasks), "events": list(events),
         "projects": [], "lists": [], "series": [], "waiting": [], "templates": [],
         "settings": {"eveningPreview": evening or {"enabled": False, "time": "21:30"}, "day": {"wake": None, "bed": None, "cutoff": cutoff, "setupDone": True}}, "quarantine": []}
    d.update(extra); return d

CONTRAST_JS = """() => {
  const parse = c => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(',').map(x => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = c => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const blend = (f, b, a) => ({ r: f.r * a + b.r * (1 - a), g: f.g * a + b.g * (1 - a), b: f.b * a + b.b * (1 - a) });
  const bgOf = el => { const chain = []; for (let e = el; e; e = e.parentElement) chain.push(e); let bg = { r: 255, g: 255, b: 255 };
    for (const e of chain.reverse()) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) bg = blend(c, bg, c.a); } return bg; };
  const opacityOf = el => { let o = 1; for (let e = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  const bad = []; const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    if (cs.visibility === 'hidden' || cs.display === 'none' || r.width === 0 || r.height === 0) continue;
    if (el.closest('[hidden], noscript, script, style') || el.closest('details:not([open])') && !el.matches('summary') && !el.closest('summary')) continue;
    const fg = parse(cs.color); if (!fg) continue;
    const bg = bgOf(el); const o = opacityOf(el);
    const eff = blend(fg, bg, (fg.a ?? 1) * o);
    const L1 = lum(eff) + 0.05, L2 = lum(bg) + 0.05; const ratio = Math.max(L1, L2) / Math.min(L1, L2);
    if (ratio < 4.5) bad.push(`${el.tagName.toLowerCase()}.${el.className}: ${n.textContent.trim().slice(0, 30)} → ${ratio.toFixed(2)}`);
  }
  return bad;
}"""

STR = {
    'ru': {'gearLabel': 'Настройки и меню', 'cal_month': 'Октябрь 2026', 'wd': 'Пн', 'sun': 'Вс', 'tabs': ['Сегодня', 'Календарь', 'Задачи', 'Списки', 'Цели'], 'weekday': 'Пятница', 'date': '9 октября',
           'edit': 'Изменить', 'move': 'Перенести…', 'dup': 'Дублировать', 'wait': 'Ожидаю от других', 'del': 'Удалить', 'toEvent': 'Сделать событием', 'toTask': 'Сделать задачей',
           'add': 'Добавить', 'buy': 'Купить', 'home': 'Дом', 'out': 'Закончилось', 'low': 'Заканчивается', 'have': 'Есть', 'tails': 'Хвосты', 'prepAdd': 'Добавить подготовку', 'prep': 'Подготовка',
           'rename': 'Переименовать', 'cats': 'Категории', 'saveTpl': 'Сохранить как шаблон', 'blank': 'Пустой список', 'tplManage': 'Шаблоны…'},
    'en': {'gearLabel': 'Settings and menu', 'cal_month': 'October 2026', 'wd': 'Mon', 'sun': 'Sun', 'tabs': ['Today', 'Calendar', 'Tasks', 'Lists', 'Goals'], 'weekday': 'Friday', 'date': 'October 9',
           'edit': 'Edit', 'move': 'Reschedule…', 'dup': 'Duplicate', 'wait': 'Waiting for others', 'del': 'Delete', 'toEvent': 'Make it an event', 'toTask': 'Make it a task',
           'add': 'Add', 'buy': 'Buy', 'home': 'Home', 'out': 'Out', 'low': 'Running low', 'have': 'In stock', 'tails': 'Tails', 'prepAdd': 'Add preparation', 'prep': 'Preparation',
           'rename': 'Rename', 'cats': 'Categories', 'saveTpl': 'Save as template', 'blank': 'Blank list', 'tplManage': 'Templates…'},
}

with sync_playwright() as p:
    browser = p.chromium.launch()
    _plain_context = browser.new_context
    def _context_with_ask(*a, **k):
        c = _plain_context(*a, **k); c.add_init_script(ASK_SHIM); return c
    browser.new_context = _context_with_ask

    def new_ctx(lang='ru', theme=None):
        c = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                                timezone_id='Europe/Athens', locale='ru-RU' if lang == 'ru' else 'en-US', accept_downloads=True)
        return c

    class Session:
        def __init__(self, lang='ru', theme=None, when='2026-10-09T12:00:00+03:00', data=None, device=None):
            self.lang = lang
            self.ctx = new_ctx(lang)
            self.pg = self.ctx.new_page()
            self.errors, self._dialogs, self.requests = [], [], []
            self.pg.on('pageerror', lambda e: self.errors.append(str(e)))
            self.pg.on('console', lambda m: self.errors.append('console: ' + m.text) if m.type == 'error' else None)
            self.pg.on('request', lambda r: self.requests.append(r.url))
            def on_dialog(d):
                self._dialogs.append(d.message); d.accept()
            self.pg.on('dialog', on_dialog)
            self.when = when
            self.pg.clock.set_fixed_time(when)
            self.pg.goto(BASE + 'tests.css')
            init = {'organizer:language': lang}
            if theme: init['organizer:appearance'] = theme
            if data is not None: init['organizer:data'] = json.dumps(data)
            if device is not None: init['organizer:device'] = json.dumps(device)
            for k, v in init.items():
                self.pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [k, v])
            self.pg.goto(BASE)
            self.pg.wait_for_function('() => window.__organizerReady === true', timeout=10000)
            if data is None:
                self.pg.click('[data-action="onboarding.skip"]')
                self.pg.wait_for_selector('nav#nav button')
        @property
        def dialogs(self):
            return self._dialogs + asked(self.pg)
        def at(self, iso):
            self.when = iso
            self.pg.clock.set_fixed_time(iso)
            self.pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        def tick(self, ms=1000):
            # the page clock is frozen; the click guard after a swipe/long press compares Date.now(), so move the clock on
            import datetime
            self.when = datetime.datetime.fromisoformat(self.when) + datetime.timedelta(milliseconds=ms)
            self.when = self.when.isoformat()
            self.pg.clock.set_fixed_time(self.when)
        def reload(self):
            self.pg.reload(); self.pg.wait_for_function('() => window.__organizerReady === true', timeout=10000)
        def doc(self):
            return self.pg.evaluate("JSON.parse(localStorage.getItem('organizer:data') || 'null')")
        def device(self):
            return self.pg.evaluate("JSON.parse(localStorage.getItem('organizer:device') || '{}')")
        def tab(self, name):
            self.pg.click(f'nav [data-tab="{name}"]')
            self.pg.wait_for_timeout(30)
        # ---- 0.5.0 helpers ----
        def sheet(self):
            return self.pg.locator('#sheet-root .sheet')
        def wait_sheet(self):
            self.pg.wait_for_selector('#sheet-root .sheet')
            self.pg.wait_for_timeout(260)  # the slide-in animation
        def no_sheet(self):
            return self.pg.locator('#sheet-root .sheet').count() == 0
        def close_sheet(self):
            self.pg.click('#sheet-root .sheet-head [data-action="sheet.close"]')
        def fab(self):
            self.pg.click('#fab'); self.wait_sheet()
        def quick(self, text, submit=True):
            self.fab()
            self.pg.fill('#sheet-root textarea[name=text]', text)
            if submit: self.pg.click('#sheet-root form[data-form="task.quickAdd"] button[type=submit]')
        def row(self, title):
            return self.pg.locator('#main .row', has_text=title).first
        def more(self, title):
            # task and event rows have no «···» (0.5.0): the actions menu opens on a long press / right click
            r = self.row(title)
            if r.locator('.more').count(): r.locator('.more').click()
            else: r.locator('.ttext').first.click(button='right')
            self.wait_sheet()
        def item(self, label):
            self.pg.locator('#sheet-root .menuitem', has_text=label).first.click()
        def menu_item(self, title, label):
            self.more(title); self.item(label)
        def open_title(self, title):
            self.row(title).locator('.ttext').click(); self.wait_sheet()
        def go(self, tab):
            self.pg.click('#more-btn'); self.wait_sheet()
            self.pg.click(f'#sheet-root [data-action="go"][data-tab="{tab}"]')
        def back(self):
            self.pg.click('#back-btn')
        def tasks(self, title=None):
            ts = [t for t in self.doc()['tasks'] if not t['deletedAt']]
            return [t for t in ts if t['title'] == title] if title else ts
        def events(self, title=None):
            es = [e for e in self.doc()['events'] if not e['deletedAt']]
            return [e for e in es if e['title'] == title] if title else es
        def text(self):
            return self.pg.inner_text('main')
        def close(self):
            self.ctx.close()



    FLOWS = []
    def flow(*langs_or_none):
        def deco(fn):
            FLOWS.append((fn, langs_or_none))
            return fn
        return deco



    # 0.10.0 — Russian only (English is paused). The page clock is Friday 9 October 2026, 12:00.
    def d10(**kw):
        d = doc4(**kw); d['schemaVersion'] = 7; d.setdefault('goals', [])
        return d
    def data_titles(s, f=lambda t: True):
        return [t['title'] for t in s.doc()['tasks'] if not t['deletedAt'] and f(t)]
    def titles_in(pg, sel='#main .irow'):
        return [x.strip() for x in pg.locator(sel + ' .title').all_inner_texts()]
    def mouse_drag(s, row, target, after=True, hold=650, shot=None):
        pg = s.pg
        b = row.bounding_box(); t = target.bounding_box()
        x = b['x'] + b['width'] * 0.6; y = b['y'] + b['height'] / 2
        ty = t['y'] + t['height'] * (0.85 if after else 0.15)
        pg.mouse.move(x, y); pg.mouse.down(); pg.wait_for_timeout(hold)
        lifted = pg.locator('.lifted').count() == 1
        for i in range(1, 13):
            pg.mouse.move(x, y + (ty - y) * i / 12); pg.wait_for_timeout(16)
            if i == 7 and shot: pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(SHOTS, shot))
        pg.mouse.up(); pg.wait_for_timeout(120); s.tick(1000)
        return lifted
    def touch_drag(s, row, target, after=True, hold=650):
        pg = s.pg
        cdp = pg.context.new_cdp_session(pg)
        b = row.bounding_box(); t = target.bounding_box()
        x = b['x'] + b['width'] * 0.6; y = b['y'] + b['height'] / 2
        ty = t['y'] + t['height'] * (0.85 if after else 0.15)
        sy = pg.evaluate('scrollY')
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
        pg.wait_for_timeout(hold)
        lifted = pg.locator('.lifted').count() == 1
        for i in range(1, 13):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y + (ty - y) * i / 12}]}); pg.wait_for_timeout(16)
        no_scroll = pg.evaluate('scrollY') == sy
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(120); s.tick(1000)
        return lifted, no_scroll

    def touch_hold(s, row, hold=650):
        pg = s.pg
        cdp = pg.context.new_cdp_session(pg)
        b = row.bounding_box(); x = b['x'] + b['width'] * 0.6; y = b['y'] + b['height'] / 2
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
        pg.wait_for_timeout(hold)
        lifted = pg.locator('.lifted').count() == 1
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(300); s.tick(1000)
        return lifted

    # =============================================================== moving tasks by holding them
    @flow('ru')
    def task_drag_flow(lang):
        L = '[ru] '
        T = '2026-10-09'
        tasks = [task('a', 'Раз', 'day', T), task('b', 'Два', 'day', T), task('x', 'Завтрашняя', 'day', '2026-10-10'), task('c', 'Три', 'day', T),
                 task('d', 'Сделанная', 'day', T, done=True, completedAt=NOWISO, doneDay=T), task('n1', 'Идея А'), task('n2', 'Идея Б'), task('n3', 'Идея В')]
        s = Session(lang, data=d10(tasks=tasks, events=[event('e1', 'Пара', '2026-10-09T10:00')])); pg = s.pg
        rows = lambda: pg.locator('#today-list .trow[data-drag]')
        check(L + '«Сегодня»: двигать можно только несделанные задачи этого дня', rows().count() == 3 and pg.locator('#today-list .trow.is-done[data-drag]').count() == 0 and pg.locator('#today-list .erow[data-drag]').count() == 0)
        lifted, no_scroll = touch_drag(s, rows().nth(2), rows().nth(0), after=False)
        check(L + 'Пальцем: задача поднимается и встаёт первой', lifted and titles_in(pg, '#today-list .trow') == ['Три', 'Раз', 'Два', 'Сделанная'], str(titles_in(pg, '#today-list .trow')))
        check(L + 'Пока задача поднята, страница не прокручивается', no_scroll)
        check(L + 'После перетаскивания ничего не открылось', s.no_sheet())
        check(L + 'В данных переставлены только эти задачи: завтрашняя и сделанная на своих местах', data_titles(s) == ['Три', 'Раз', 'Завтрашняя', 'Два', 'Сделанная', 'Идея А', 'Идея Б', 'Идея В'], str(data_titles(s)))
        lifted = mouse_drag(s, rows().nth(0), rows().nth(2), after=True, shot='v10-today-dragging.png')
        check(L + 'Мышью: первая задача — в конец', lifted and titles_in(pg, '#today-list .trow') == ['Раз', 'Два', 'Три', 'Сделанная'], str(titles_in(pg, '#today-list .trow')))
        lifted = touch_hold(s, rows().nth(1))
        check(L + 'Удержать и отпустить, не двигая: открывается меню задачи, как раньше', lifted and pg.locator('#sheet-root .menuitem', has_text='Перенести').count() == 1)
        s.close_sheet(); pg.wait_for_timeout(300)
        check(L + 'Порядок не изменился', titles_in(pg, '#today-list .trow') == ['Раз', 'Два', 'Три', 'Сделанная'])
        s.more('Два')
        check(L + 'Правый клик — то же меню', pg.locator('#sheet-root .menuitem', has_text='Перенести').count() == 1)
        s.close_sheet(); pg.wait_for_timeout(300)
        b = s.row('Два').locator('.ttext').bounding_box(); x, y = b['x'] + 40, b['y'] + b['height'] / 2
        pg.mouse.move(x, y); pg.mouse.down()
        for i in range(1, 9): pg.mouse.move(x + 90 * i / 8, y)
        pg.mouse.up(); pg.wait_for_timeout(80); s.tick(1000)
        check(L + 'Свайп вправо по-прежнему делает отступ', next(t for t in s.doc()['tasks'] if t['id'] == 'b').get('indent') is True and s.no_sheet())
        s.open_title('Три')
        check(L + 'Тап открывает задачу', pg.locator('#sheet-root form[data-form="task.edit"]').count() == 1)
        s.close_sheet(); pg.wait_for_timeout(300)
        s.reload()
        check(L + 'Порядок сохраняется после перезапуска', titles_in(pg, '#today-list .trow') == ['Раз', 'Два', 'Три', 'Сделанная'])
        # «Задачи»: «Без даты»
        s.tab('tasks')
        nd = lambda: pg.locator('#main .nodate .trow[data-drag]')
        check(L + '«Задачи»: «Без даты» можно переставлять', nd().count() == 3)
        lifted, _ = touch_drag(s, nd().nth(0), nd().nth(2), after=True)
        check(L + '«Без даты»: «Идея А» — в конец', titles_in(pg, '#main .nodate .trow') == ['Идея Б', 'Идея В', 'Идея А'], str(titles_in(pg, '#main .nodate .trow')))
        check(L + 'Задачи разных дней — разные группы перетаскивания', len(set(pg.locator('#main .thisweek .trow[data-drag]').evaluate_all('rs => rs.map(r => r.dataset.drag)'))) == 2)
        s.tab('calendar')
        check(L + 'В календаре задачи не перетаскиваются', pg.locator('#main .trow[data-drag]').count() == 0)
        check(L + 'Нет ошибок страницы', not s.errors, str(s.errors[:2]))
        s.close()

    # =============================================================== task groups (optional, off by default)
    @flow('ru')
    def groups_flow(lang):
        L = '[ru] '
        T = '2026-10-09'
        tasks = [task('a', 'Прочитать главу 3', 'day', T), task('b', 'Купить плитку'), task('c', 'Эссе по антропологии', 'day', '2026-10-12')]
        s = Session(lang, data=d10(tasks=tasks)); pg = s.pg
        s.tab('tasks')
        check(L + 'По умолчанию групп нет: ни переключателя, ни поля в задаче', pg.locator('#main .tasks-by').count() == 0)
        s.open_title('Прочитать главу 3')
        check(L + '…в редакторе нет поля «Группа»', pg.locator('#sheet-root select[name=group]').count() == 0)
        s.close_sheet(); pg.wait_for_timeout(300)
        s.go('settings'); pg.wait_for_timeout(60)
        check(L + 'В «Настройках» есть «Группы задач», выключено', pg.locator('#main input[data-action="groups.toggle"]').count() == 1 and not pg.is_checked('#main input[data-action="groups.toggle"]'))
        pg.check('#main input[data-action="groups.toggle"]'); pg.wait_for_timeout(60)
        check(L + 'Включено и сохранено', s.doc()['settings']['groups']['enabled'] is True)
        s.tab('tasks')
        check(L + 'В «Задачах» появился выбор «По датам / По группам»', pg.locator('#main .tasks-by [data-action="tasks.by"]').count() == 2)
        s.open_title('Прочитать главу 3')
        pg.select_option('#sheet-root select[name=group]', '+'); pg.wait_for_timeout(40)
        check(L + '«Новая группа…» показывает поле для имени', pg.locator('#sheet-root [data-newgroup]').is_visible())
        pg.fill('#sheet-root input[name=newGroup]', 'Учёба')
        pg.click('#sheet-root form[data-form="task.edit"] button[type=submit]'); pg.wait_for_timeout(80)
        gl = s.doc()['settings']['groups']['list']
        check(L + 'Группа создана, задача в ней', [g['title'] for g in gl] == ['Учёба'] and s.tasks('Прочитать главу 3')[0].get('groupId') == gl[0]['id'])
        check(L + '«По датам»: под задачей видно её группу', 'Учёба' in s.row('Прочитать главу 3').inner_text())
        pg.click('#main [data-action="tasks.by"][data-v="group"]'); pg.wait_for_timeout(60)
        heads = [h.split('\n')[0] for h in pg.locator('#main .fold.grp .foldhead').all_inner_texts()]
        check(L + '«По группам»: «Учёба», затем «Без группы»', heads[:2] == ['Учёба 1', 'Без группы 2'] or (len(heads) == 2 and heads[0].startswith('Учёба') and heads[1].startswith('Без группы')), str(heads))
        check(L + 'Выбор вида запоминается', s.device().get('tasksBy') == 'group')
        pg.click('#main [data-action="group.newOpen"]'); s.wait_sheet()
        pg.fill('#sheet-root textarea[name=title]', 'Кухня'); pg.keyboard.press('Enter'); pg.wait_for_timeout(80)
        gid = next(g['id'] for g in s.doc()['settings']['groups']['list'] if g['title'] == 'Кухня')
        pg.click(f'#main [data-action="group.addOpen"][data-id="{gid}"]'); s.wait_sheet()
        pg.fill('#sheet-root textarea[name=text]', 'Выбрать мойку\nЗаказать фартук\nКупить смеситель')
        pg.click('#sheet-root form[data-form="group.addTasks"] button[type=submit]'); pg.wait_for_timeout(80)
        check(L + 'Дела добавлены прямо в группу (без даты)', data_titles(s, lambda t: t.get('groupId') == gid) == ['Выбрать мойку', 'Заказать фартук', 'Купить смеситель'])
        kit = lambda: pg.locator(f'#main .fold.grp[data-fold="grp:{gid}"] .trow[data-drag]')
        lifted, _ = touch_drag(s, kit().nth(2), kit().nth(0), after=False)
        check(L + 'Внутри группы дела переставляются', titles_in(pg, f'#main .fold.grp[data-fold="grp:{gid}"] .trow') == ['Купить смеситель', 'Выбрать мойку', 'Заказать фартук'])
        pg.screenshot(path=os.path.join(SHOTS, 'v10-groups.png'), full_page=True)
        for theme in ('dark', 'light'):
            pg.evaluate("m => localStorage.setItem('organizer:appearance', m)", theme); s.reload(); s.tab('tasks'); pg.wait_for_timeout(100)
            bad = pg.evaluate(CONTRAST_JS) if pg.locator('#main .fold.grp').count() else ['вид «По группам» не открыт']
            check(L + f'«По группам» читается ({theme})', not bad, '; '.join(bad[:3]))
            over = pg.evaluate("() => document.documentElement.scrollWidth > window.innerWidth")
            check(L + f'«По группам» без горизонтальной прокрутки ({theme})', not over)
        pg.click(f'#main [data-action="group.menu"][data-id="{gid}"]'); s.wait_sheet()
        pg.click('#sheet-root [data-action="group.renameOpen"]'); pg.wait_for_timeout(60)
        pg.fill('#sheet-root textarea[name=title]', 'учёба'); pg.keyboard.press('Enter'); pg.wait_for_timeout(80)
        check(L + 'Переименовать в имя другой группы нельзя — сказано почему', 'уже есть' in pg.inner_text('#banners'), pg.inner_text('#banners')[:120])
        pg.fill('#sheet-root textarea[name=title]', 'Кухня и плитка'); pg.keyboard.press('Enter'); pg.wait_for_timeout(80)
        check(L + 'Переименовано', any(g['title'] == 'Кухня и плитка' for g in s.doc()['settings']['groups']['list']))
        pg.evaluate('window.__askManual = true')
        pg.click(f'#main [data-action="group.menu"][data-id="{gid}"]'); s.wait_sheet()
        pg.click('#sheet-root [data-action="group.delete"]'); pg.wait_for_timeout(80)
        txt = pg.inner_text('#sheet-root .sheet')
        check(L + 'Удаление группы спрашивает и говорит, что дела останутся', 'Удалить группу «Кухня и плитка»?' in txt and 'останутся' in txt and '(3)' in txt, txt[:120])
        pg.click('#sheet-root [data-action="confirm.ok"]'); pg.wait_for_timeout(80)
        check(L + 'Группа удалена, её дела — «Без группы»', not any(g['title'] == 'Кухня и плитка' and not g['deletedAt'] for g in s.doc()['settings']['groups']['list'])
              and len(data_titles(s)) == 6 and 'Без группы 5' in pg.inner_text('#main').replace('\n', ' '))
        s.tab('today')
        check(L + '«Сегодня» не изменился: групп там не видно', 'Учёба' not in pg.inner_text('#today-list'))
        s.go('settings'); pg.wait_for_timeout(60); pg.uncheck('#main input[data-action="groups.toggle"]'); pg.wait_for_timeout(60)
        s.tab('tasks')
        check(L + 'Выключено: переключателя нет, вид — по датам', pg.locator('#main .tasks-by').count() == 0 and pg.locator('#main .nodate').count() == 1)
        check(L + '…а группы и привязки сохранились', s.doc()['settings']['groups']['enabled'] is False and s.tasks('Прочитать главу 3')[0].get('groupId'))
        check(L + 'Нет ошибок страницы', not s.errors, str(s.errors[:2]))
        s.close()


    # =============================================================== 0.10.1: «Завершить день» on «Вечер»; swipe back; no focus ring
    def touch_swipe(s, x0, y0, dx, dy=0, steps=10):
        pg = s.pg
        cdp = pg.context.new_cdp_session(pg)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
        mid = None
        for i in range(1, steps + 1):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + dx * i / steps, 'y': y0 + dy * i / steps}]})
            pg.wait_for_timeout(16)
            if i == steps // 2: mid = pg.evaluate("getComputedStyle(document.querySelector('#main')).transform")
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        pg.wait_for_timeout(400); s.tick(1000)
        return mid
    def on_evening(pg): return pg.locator('#main [data-evening]').count() == 1
    def open_evening(s):
        s.pg.click('#more-btn'); s.wait_sheet(); s.pg.click('#sheet-root [data-action="go"][data-tab="evening"]'); s.pg.wait_for_timeout(60)

    @flow('ru')
    def evening_finish_flow(lang):
        L = '[ru] '
        # the owner's case: the day ends at 03:00, the overview opens by itself after 21:30, and at 00:52
        # «Закрыть» did not start the next day → the button is now «Завершить день»
        d = d10(tasks=[task('a', 'Не успела', 'day', '2026-10-09'), task('b', 'Завтрашнее', 'day', '2026-10-10')], cutoff='03:00', evening={"enabled": True, "time": "21:30"})
        s = Session(lang, data=d, when='2026-10-10T00:52:00+03:00'); pg = s.pg
        check(L + 'В 00:52 (день до 03:00) вечер открылся сам', on_evening(pg))
        btns = pg.locator('#main [data-evening] button').all_inner_texts()
        check(L + 'Кнопка «Вечера» теперь «Завершить день», «Закрыть» больше нет', btns == ['Завершить день'] and pg.locator('#main [data-action="evening.finish"]').count() == 1, str(btns))
        geo = pg.evaluate("() => { const h = document.querySelector('#main [data-evening] h2').getBoundingClientRect(), b = document.querySelector('#main [data-evening] button').getBoundingClientRect(); return Math.abs(h.top + h.height / 2 - (b.top + b.height / 2)) < 12; }")
        check(L + 'Заголовок и кнопка — в одну строку', geo)
        pg.screenshot(path=os.path.join(SHOTS, 'v101-evening.png'))
        # swiping back
        card = pg.locator('#main [data-evening]').bounding_box()
        mid = touch_swipe(s, 150, card['y'] + card['height'] / 2, 40)
        check(L + 'Короткий свайп вправо: страница сдвигается за пальцем и возвращается на место', mid not in (None, 'none') and on_evening(pg) and pg.evaluate("document.querySelector('#main').style.transform") == '', str(mid))
        touch_swipe(s, 150, card['y'] + card['height'] / 2, 20, dy=260)
        check(L + 'Свайп вниз — не «назад»', on_evening(pg))
        touch_swipe(s, 150, card['y'] + card['height'] / 2, 240)
        check(L + 'Свайп вправо через полэкрана: выход на «Сегодня», день не завершён', not on_evening(pg) and pg.inner_text('header h1') == 'Пятница' and 'dayFinishedThrough' not in s.device())
        open_evening(s)
        row = pg.locator('#main .trow', has_text='Завтрашнее').first.bounding_box()
        touch_swipe(s, 150, row['y'] + row['height'] / 2, 200)
        check(L + 'Свайп по самой задаче — это её свайп, а не выход', on_evening(pg))
        ind = lambda: next(t for t in s.doc()['tasks'] if t['id'] == 'b').get('indent')
        check(L + 'Свайп по задаче сдвинул её вправо (отступ), как раньше', ind() is True)
        pg.evaluate("() => { const d = JSON.parse(localStorage.getItem('organizer:data')); for (const t of d.tasks) delete t.indent; localStorage.setItem('organizer:data', JSON.stringify(d)); }")
        s.reload(); open_evening(s)
        row = pg.locator('#main .trow', has_text='Завтрашнее').first.bounding_box()
        touch_swipe(s, 8, row['y'] + row['height'] / 2, 240)
        check(L + 'От самого левого края — выход даже с задачи', not on_evening(pg))
        check(L + '…и задача от этого не сдвинулась вправо', ind() is not True)
        before = pg.inner_text('header h1')
        touch_swipe(s, 150, 300, 240)
        check(L + 'На главных вкладках свайп вправо ничего не делает', pg.inner_text('header h1') == before and pg.evaluate("document.querySelector('#main').style.transform") == '')
        s.go('settings'); pg.wait_for_timeout(60)
        touch_swipe(s, 150, 300, 240)
        check(L + 'Из «Настроек» — тоже свайпом', pg.locator('#main input[data-action="groups.toggle"]').count() == 0 and pg.locator('#back-btn').is_hidden())
        # ending the day from the evening
        open_evening(s)
        pg.evaluate('window.__askManual = true')
        pg.click('#main [data-action="evening.finish"]'); pg.wait_for_timeout(80)
        txt = pg.inner_text('#sheet-root .sheet') if pg.locator('#sheet-root .sheet-ask').count() else ''
        check(L + '«Завершить день» спрашивает панелью и называет оба дня', 'пт, 9 окт' in txt and 'сб, 10 окт' in txt, txt[:120])
        pg.click('#sheet-root [data-action="confirm.ok"]'); pg.wait_for_timeout(80)
        check(L + 'После «Завершить день»: вечер закрыт, «Сегодня» — суббота', not on_evening(pg) and pg.inner_text('header h1') == 'Суббота' and s.device().get('dayFinishedThrough') == '2026-10-09')
        check(L + '…и на ней завтрашнее дело', 'Завтрашнее' in pg.inner_text('#today-list'))
        open_evening(s)
        check(L + 'Если день уже завершён, кнопки на «Вечере» нет', pg.locator('#main [data-evening] button').count() == 0)
        pg.click('#back-btn'); pg.wait_for_timeout(60)
        for theme in ('dark', 'light'):
            pg.evaluate("m => localStorage.setItem('organizer:appearance', m)", theme)
            pg.evaluate("() => { const d = JSON.parse(localStorage.getItem('organizer:device') || '{}'); delete d.dayFinishedThrough; localStorage.setItem('organizer:device', JSON.stringify(d)); }")
            s.reload(); open_evening(s); pg.wait_for_timeout(250)
            bad = pg.evaluate(CONTRAST_JS)
            check(L + f'«Вечер» с кнопкой читается ({theme})', pg.locator('#main [data-action="evening.finish"]').count() == 1 and not bad, '; '.join(bad[:3]))
            pg.click('#back-btn'); pg.wait_for_timeout(60)
        check(L + 'Нет ошибок страницы', not s.errors, str(s.errors[:2]))
        s.close()

    @flow('ru')
    def focus_ring_flow(lang):
        L = '[ru] '
        s = Session(lang, data=d10(tasks=[task('a', 'Дело', 'day', '2026-10-09')])); pg = s.pg
        s.tab('tasks'); pg.click('#main [data-action="nodate.open"]'); s.wait_sheet()
        pg.focus('#sheet-root textarea[name=text]'); pg.wait_for_timeout(60)
        ow = pg.evaluate("() => { const c = getComputedStyle(document.activeElement); return [document.activeElement.name, c.outlineStyle, c.outlineWidth]; }")
        check(L + 'Поле в панели: голубой рамки при вводе нет', ow[0] == 'text' and (ow[1] == 'none' or ow[2] == '0px'), str(ow))
        pg.screenshot(path=os.path.join(SHOTS, 'v101-nodate-focus.png'))
        s.close_sheet(); pg.wait_for_timeout(300)
        s.open_title('Дело'); pg.focus('#sheet-root textarea[name=title]'); pg.wait_for_timeout(60)
        ow = pg.evaluate("() => { const c = getComputedStyle(document.activeElement); return [c.outlineStyle, c.outlineWidth]; }")
        check(L + 'Название в редакторе: рамки тоже нет', ow[0] == 'none' or ow[1] == '0px', str(ow))
        s.close_sheet(); pg.wait_for_timeout(300)
        pg.keyboard.press('Tab'); pg.keyboard.press('Tab')
        okb = pg.evaluate("() => { const e = document.activeElement; if (!e || e.tagName !== 'BUTTON') return 'not a button: ' + (e && e.tagName); const c = getComputedStyle(e); return c.outlineStyle !== 'none' && c.outlineWidth !== '0px'; }")
        check(L + 'У кнопок с клавиатуры рамка фокуса осталась (для доступности)', okb is True, str(okb))
        check(L + 'Нет ошибок страницы', not s.errors, str(s.errors[:2]))
        s.close()

    # =============================================================== 0.10.2: the day of «Новые дела»
    def cal_day(s, date):
        s.pg.click(f'#main [data-action="cal.select"][data-date="{date}"]'); s.pg.wait_for_timeout(40)
    @flow('ru')
    def quick_day_flow(lang):
        L = '[ru] '
        s = Session(lang, data=d10(tasks=[])); pg = s.pg
        lab = lambda: pg.inner_text('#sheet-root .quick-to-text')
        on = lambda: pg.locator('#sheet-root [data-action="quick.day"].on').all_inner_texts()
        plan = lambda title: s.tasks(title)[0]['plan']
        add = lambda: pg.click('#sheet-root form[data-form="task.quickAdd"] button[type=submit]')
        s.fab()
        check(L + 'По умолчанию — как раньше: «Сегодня» выбрано, «На пт, 9 окт»', on() == ['Сегодня'] and lab() == 'На пт, 9 окт', f'{on()} {lab()}')
        check(L + 'Кнопок не прибавилось: «Сегодня», «Завтра» и «Добавить»', pg.locator('#sheet-root form[data-form="task.quickAdd"] button').count() == 3)
        pg.click('#sheet-root [data-action="quick.day"][data-v="base"]')
        check(L + 'Ещё раз на «Сегодня» — ничего не выбрано, «Без даты»', on() == [] and lab() == 'Без даты', f'{on()} {lab()}')
        pg.fill('#sheet-root textarea[name=text]', 'Идея для курсовой'); add(); pg.wait_for_timeout(80)
        check(L + 'Дело записано без даты', plan('Идея для курсовой') == {'kind': 'none', 'date': None}, str(plan('Идея для курсовой')))
        s.fab()
        check(L + 'Открыла снова — опять «Сегодня»', on() == ['Сегодня'])
        pg.click('#sheet-root [data-action="quick.day"][data-v="tomorrow"]')
        check(L + '«Завтра» — «На сб, 10 окт»', on() == ['Завтра'] and lab() == 'На сб, 10 окт')
        pg.click('#sheet-root [data-action="quick.day"][data-v="tomorrow"]')
        check(L + 'Ещё раз на «Завтра» — «Без даты»', on() == [] and lab() == 'Без даты')
        pg.fill('#sheet-root textarea[name=text]', 'Купить хлеб завтра'); add(); pg.wait_for_timeout(80)
        check(L + 'День, написанный в строке, по-прежнему главнее', plan('Купить хлеб') == {'kind': 'day', 'date': '2026-10-10'}, str(s.tasks('Купить хлеб')[:1]))
        s.fab()
        geo = pg.evaluate("""() => { const p = document.querySelector('#sheet-root .quick-pick').getBoundingClientRect(), l = document.querySelector('#sheet-root .quick-to-text').getBoundingClientRect();
            return { covers: p.left <= l.left + 1 && p.right >= l.right - 1 && p.top <= l.top + 1 && p.bottom >= l.bottom - 1, h: p.height, type: document.querySelector('#sheet-root .quick-pick').type }; }""")
        check(L + 'Строка «На …» — это поле даты поверх текста (по нажатию открывается календарь телефона)', geo['covers'] and geo['h'] >= 30 and geo['type'] == 'date', str(geo))
        pg.fill('#sheet-root .quick-pick', '2026-10-14'); pg.wait_for_timeout(60)
        check(L + 'Выбран день в календаре: «На ср, 14 окт», кнопки не выбраны', lab() == 'На ср, 14 окт' and on() == [], f'{on()} {lab()}')
        pg.fill('#sheet-root textarea[name=text]', 'Сдать эссе'); add(); pg.wait_for_timeout(80)
        check(L + 'Дело на 14 октября', plan('Сдать эссе') == {'kind': 'day', 'date': '2026-10-14'})
        s.fab(); pg.fill('#sheet-root .quick-pick', '2026-10-10'); pg.wait_for_timeout(60)
        check(L + 'Выбрала в календаре завтрашний день — подсвечено «Завтра»', on() == ['Завтра'] and lab() == 'На сб, 10 окт')
        pg.fill('#sheet-root .quick-pick', ''); pg.wait_for_timeout(60)
        check(L + '«Сбросить» в календаре — «Без даты»', on() == [] and lab() == 'Без даты')
        pg.click('#sheet-root [data-action="quick.day"][data-v="base"]')
        check(L + 'И снова «Сегодня»', on() == ['Сегодня'] and lab() == 'На пт, 9 окт' and pg.input_value('#sheet-root .quick-pick') == '2026-10-09')
        # a line with a time asks «задача или событие?»; «как текст» follows the chosen day
        pg.click('#sheet-root [data-action="quick.day"][data-v="base"]')
        pg.fill('#sheet-root textarea[name=text]', 'Позвонить в 15:00'); add(); pg.wait_for_timeout(80)
        if pg.locator('#sheet-root [data-action="quick.asText"]').count():
            pg.click('#sheet-root [data-action="quick.asText"]'); pg.wait_for_timeout(80)
        check(L + 'Строка со временем «как текст» при «Без даты» — без даты', plan('Позвонить в 15:00') == {'kind': 'none', 'date': None}, str(s.tasks('Позвонить')[:1]))
        for theme in ('dark', 'light'):
            pg.evaluate("m => localStorage.setItem('organizer:appearance', m)", theme); s.reload(); s.fab(); pg.wait_for_timeout(250)
            bad = pg.evaluate(CONTRAST_JS)
            over = pg.evaluate("() => document.documentElement.scrollWidth > window.innerWidth")
            check(L + f'«Новые дела» читаются и помещаются ({theme})', not bad and not over, '; '.join(bad[:3]))
            pg.screenshot(path=os.path.join(SHOTS, f'v102-quick-{theme}.png'))
            s.close_sheet(); pg.wait_for_timeout(300)
        # ⚙: start without a date (this device only)
        s.go('settings'); pg.wait_for_timeout(60)
        check(L + 'В «Настройках» есть «Новые дела → Начинать без даты», выключено', pg.locator('#main input[data-action="quick.start"]').count() == 1 and not pg.is_checked('#main input[data-action="quick.start"]'))
        before = s.doc()['settings']
        pg.check('#main input[data-action="quick.start"]'); pg.wait_for_timeout(60)
        check(L + 'Сохранено на этом устройстве, в данных ничего не поменялось', s.device().get('quickStart') == 'none' and s.doc()['settings'] == before)
        s.back(); s.fab()
        check(L + 'Теперь «Новые дела» начинаются без даты', on() == [] and lab() == 'Без даты')
        pg.fill('#sheet-root textarea[name=text]', 'Мысль'); add(); pg.wait_for_timeout(80)
        check(L + '…и дело без даты', plan('Мысль') == {'kind': 'none', 'date': None})
        s.fab(); pg.click('#sheet-root [data-action="quick.day"][data-v="base"]')
        check(L + 'Нажала «Сегодня» — на сегодня', on() == ['Сегодня'] and lab() == 'На пт, 9 окт')
        s.close_sheet(); pg.wait_for_timeout(300)
        s.tab('calendar'); cal_day(s, '2026-10-12'); s.fab()
        check(L + 'Из календаря на другой день — сразу этот день, без переключателя', lab() == 'На пн, 12 окт' and pg.locator('#sheet-root [data-action="quick.day"]').count() == 0)
        pg.fill('#sheet-root .quick-pick', '2026-10-13'); pg.wait_for_timeout(60)
        check(L + '…и его тоже можно поменять в календаре', lab() == 'На вт, 13 окт')
        pg.fill('#sheet-root textarea[name=text]', 'Купить краски'); add(); pg.wait_for_timeout(80)
        check(L + 'Дело на 13 октября', plan('Купить краски') == {'kind': 'day', 'date': '2026-10-13'})
        check(L + 'Нет ошибок страницы', not s.errors, str(s.errors[:2]))
        s.close()

    # =============================================================== runner
    for fn, langs in FLOWS:
        if os.environ.get('ONLY') and os.environ['ONLY'] not in fn.__name__: continue
        for args in ([(l,) for l in langs] if langs else [()]):
            try:
                fn(*args)
            except Exception as e:
                results.append((f'{fn.__name__}{args} — ИСКЛЮЧЕНИЕ', False, str(e).splitlines()[0]))
                traceback.print_exc()
    browser.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'E2E-V10: {passed}/{len(results)} checks passed')
for name, ok, detail in results:
    print(('  ✓ ' if ok else '  ✗ ') + name + (f'  — {detail}' if detail and not ok else ''))
json.dump([{'name': n, 'ok': o, 'detail': d} for n, o, d in results], open(os.path.join(OUT, 'e2e-v10-results.json'), 'w'), ensure_ascii=False, indent=1)
sys.exit(0 if passed == len(results) else 1)

