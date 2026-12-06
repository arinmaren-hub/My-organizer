// Tests added in 0.10.0 (moving tasks by holding them; task groups, an optional feature). Registered from tests.js.

import * as A from './actions.js';
import { tasksByGroup, groupsOn, liveGroups, onTasksScreen } from './selectors.js';
import { normalizeDoc, SCHEMA_VERSION } from './schema.js';

export function registerV10(h) {
  const { test, eq, ok, setup, savedDoc } = h;
  const G = 'Версия 0.10.0 — задачи переставляются, группы задач';
  const TODAY = '2026-10-09'; // the test clock: Friday 9 October 2026
  const titles = (store, f = () => true) => store.doc.tasks.filter(x => !x.deletedAt && f(x)).map(x => x.title);
  const id = (store, title) => store.doc.tasks.find(x => x.title === title && !x.deletedAt).id;

  // ---------- moving tasks ----------
  test(G, 'задачи одного дня меняются местами; остальные остаются на своих местах', () => {
    const { store } = setup();
    A.addTasksFromText(store, 'Раз\nДва', 'day', TODAY);
    A.addTasksFromText(store, 'Завтрашняя', 'day', '2026-10-10');
    A.addTasksFromText(store, 'Три\nСделанная', 'day', TODAY);
    A.setTaskDone(store, id(store, 'Сделанная'), true);
    ok(A.reorderTasks(store, [id(store, 'Три'), id(store, 'Раз'), id(store, 'Два')]));
    eq(titles(store), ['Три', 'Раз', 'Завтрашняя', 'Два', 'Сделанная'], 'чужая и сделанная не сдвинулись');
    eq(A.reorderTasks(store, [id(store, 'Сделанная'), id(store, 'Три')]), false, 'сделанную не двигают');
    eq(A.reorderTasks(store, [id(store, 'Три'), id(store, 'Три')]), false, 'повтор — отказ');
    eq(A.reorderTasks(store, [id(store, 'Три'), 'nope']), false, 'чужой id — отказ');
    const gone = id(store, 'Два');
    A.softDelete(store, 'tasks', gone);
    eq(A.reorderTasks(store, [gone, id(store, 'Три')]), false, 'удалённую — отказ');
    eq(titles(store), ['Три', 'Раз', 'Завтрашняя', 'Сделанная']);
  });

  // ---------- task groups ----------
  test(G, 'группы выключены по умолчанию; данные без них не меняются', () => {
    const { store, storage } = setup();
    A.addTasksFromText(store, 'Дело');
    eq(groupsOn(store.doc), false);
    eq(liveGroups(store.doc), []);
    eq('groups' in savedDoc(storage).settings, false, 'в настройках ничего нового, пока функцию не трогали');
    eq('groupId' in store.doc.tasks[0], false);
    eq(SCHEMA_VERSION, 7, 'формат данных прежний');
  });

  test(G, 'включение, создание, одно имя — одна группа, переименование', () => {
    const { store } = setup();
    ok(A.setGroupsEnabled(store, true));
    eq(groupsOn(store.doc), true);
    const g1 = A.addGroup(store, '  Учёба ');
    const again = A.addGroup(store, 'учёба');
    eq(again, g1, 'то же имя без учёта регистра — та же группа');
    eq(liveGroups(store.doc).map(g => g.title), ['Учёба']);
    const g2 = A.addGroup(store, 'Кухня');
    eq(A.addGroup(store, '   '), false, 'пустое имя — отказ');
    eq(A.renameGroup(store, g2, 'учёба'), false, 'имя другой группы — отказ');
    ok(A.renameGroup(store, g2, 'Кухня и плитка'));
    eq(liveGroups(store.doc).map(g => g.title), ['Учёба', 'Кухня и плитка']);
    A.setGroupsEnabled(store, false);
    eq(groupsOn(store.doc), false);
    eq(liveGroups(store.doc).length, 2, 'выключение не стирает группы');
  });

  test(G, 'задача получает группу в редакторе (в том числе новую), а без поля группы — не теряет её', () => {
    const { store } = setup();
    A.setGroupsEnabled(store, true);
    A.addTasksFromText(store, 'Прочитать главу', 'day', TODAY);
    const t = () => store.doc.tasks[0];
    const base = { title: 'Прочитать главу', kind: 'day', date: TODAY, time: '', deadline: '' };
    ok(A.editTask(store, t().id, { ...base, group: A.NEW_GROUP, newGroup: 'Учёба' }));
    const g = liveGroups(store.doc).find(x => x.title === 'Учёба');
    ok(g, 'группа создана из редактора');
    eq(t().groupId, g.id);
    ok(A.editTask(store, t().id, { ...base, title: 'Прочитать главу 3' }));
    eq(t().groupId, g.id, 'форма без поля группы (функция выключена) группу не трогает');
    ok(A.editTask(store, t().id, { ...base, group: '' }));
    eq('groupId' in t(), false, '«Без группы»');
    eq(A.editTask(store, t().id, { ...base, group: 'nope' }), false, 'несуществующая группа — отказ');
    eq(A.editTask(store, t().id, { ...base, group: A.NEW_GROUP, newGroup: ' ' }), false, 'новая группа без имени — отказ');
  });

  test(G, 'добавить дела в группу; удалить группу — дела остаются без группы', () => {
    const { store } = setup();
    A.setGroupsEnabled(store, true);
    const g = A.addGroup(store, 'Кухня');
    eq(A.addTasksFromText(store, 'Выбрать мойку\nЗаказать фартук', 'none', '', g), 2);
    eq(titles(store, x => x.groupId === g), ['Выбрать мойку', 'Заказать фартук']);
    eq(store.doc.tasks.every(x => x.plan.kind === 'none'), true, 'без даты');
    eq(A.addTasksFromText(store, 'Ещё', 'none', '', 'nope'), false, 'в несуществующую группу — отказ');
    eq(A.deleteGroup(store, g), 2, 'сколько дел осталось без группы');
    eq(liveGroups(store.doc), []);
    eq(titles(store), ['Выбрать мойку', 'Заказать фартук'], 'дела на месте');
    eq(store.doc.tasks.some(x => 'groupId' in x), false);
    eq(A.setTaskGroup(store, store.doc.tasks[0].id, g), false, 'в удалённую группу — отказ');
  });

  test(G, '«По группам»: те же дела, что в «Задачах», по группам и «Без группы»', () => {
    const { store } = setup();
    A.setGroupsEnabled(store, true);
    const study = A.addGroup(store, 'Учёба'), home = A.addGroup(store, 'Дом');
    A.addTasksFromText(store, 'Эссе', 'day', '2026-10-12', study);
    A.addTasksFromText(store, 'Вчерашнее', 'day', '2026-10-01', study);
    A.addTasksFromText(store, 'Плитка', 'none', '', home);
    A.addTasksFromText(store, 'Сама по себе', 'none');
    A.addTasksFromText(store, 'Сделано', 'none', '', home);
    A.setTaskDone(store, id(store, 'Сделано'), true);
    const r = tasksByGroup(store.doc, TODAY);
    eq(r.groups.map(x => [x.group.title, x.tasks.map(y => y.title)]), [['Учёба', ['Эссе']], ['Дом', ['Плитка']]], 'прошлые и сделанные не показываются — как в «Задачах»');
    eq(r.none.map(x => x.title), ['Сама по себе']);
    eq(onTasksScreen(store.doc.tasks.find(x => x.title === 'Вчерашнее'), TODAY), false);
    A.deleteGroup(store, home);
    eq(tasksByGroup(store.doc, TODAY).none.map(x => x.title), ['Плитка', 'Сама по себе'], 'после удаления группы её дела — «Без группы»');
  });

  test(G, 'группы переживают сохранение; испорченные записи отбрасываются', () => {
    const { store } = setup();
    A.setGroupsEnabled(store, true);
    const g = A.addGroup(store, 'Учёба');
    A.addTasksFromText(store, 'Эссе', 'none', '', g);
    const d = JSON.parse(JSON.stringify(store.doc));
    d.settings.groups.list.push({ id: 'bad id with spaces', title: 'X' }, { id: 'g2', title: '   ' }, { id: g, title: 'Дубль' }, 'мусор');
    d.tasks[0].groupId = g;
    d.tasks.push({ ...d.tasks[0], id: 't-bad', groupId: 42 });
    const n = normalizeDoc(d, { now: store.doc.updatedAt });
    const out = n.doc || n;
    eq(out.settings.groups.enabled, true);
    eq(out.settings.groups.list.map(x => x.title), ['Учёба'], 'только правильная запись');
    eq(out.tasks.find(x => x.id === d.tasks[0].id).groupId, g);
    eq('groupId' in out.tasks.find(x => x.id === 't-bad'), false, 'не-id в groupId отброшен');
  });
}
