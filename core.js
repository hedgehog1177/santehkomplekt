// Сантехкомплект — ядро без интерфейса: каталог и правила работы со списком.
// Не обращается ни к браузеру, ни к React, поэтому проверяется тестами в Node: node --test tests/
// В браузере доступно как window.SantehCore, в Node — через require('./core.js').
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SantehCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* ---------- Каталог ---------- */
const T = ['½"', '¾"', '1"'];
const p = (id, name, unit, sizes, spec, alias) => ({ id, name, unit, sizes: sizes && sizes.length ? sizes : [''], spec: spec || '', alias: alias || '' });
const CATALOG = [
  { id: 'pipes', name: 'Трубы', items: [
    p('ppr', 'Труба PPR PN20', 'м', ['Ø20', 'Ø25', 'Ø32', 'Ø40'], 'Полипропилен, ХВС', 'пп полипропилен пропилен'),
    p('pprfb', 'Труба PPR армированная стекловолокном', 'м', ['Ø20', 'Ø25', 'Ø32'], 'ГВС и отопление', 'армированная файбер стекло'),
    p('mp', 'Труба металлопластиковая PEX-AL-PEX', 'м', ['16×2,0', '20×2,0', '26×3,0'], '', 'металлопласт мп'),
    p('pex', 'Труба из сшитого полиэтилена PE-Xa', 'м', ['16×2,2', '20×2,8'], 'Тёплый пол, лучевая разводка', 'пекс сшитый'),
    p('vgp', 'Труба стальная ВГП оцинкованная', 'м', ['Ду15 (½")', 'Ду20 (¾")', 'Ду25 (1")', 'Ду32 (1¼")'], 'Ду — условный проход', 'сталь вгп оцинковка дюйм дюймовка полдюймовая'),
    p('corr', 'Гофра защитная для труб', 'м', ['Ø16', 'Ø20', 'Ø25'], 'Под металлопластик и PE-X', 'гофротруба кожух'),
  ]},
  { id: 'ppr', name: 'Фитинги PPR', items: [
    p('ppr-cpl', 'Муфта PPR', 'шт', ['Ø20', 'Ø25', 'Ø32', 'Ø40']),
    p('ppr-90', 'Угол PPR 90°', 'шт', ['Ø20', 'Ø25', 'Ø32'], '', 'отвод колено уголок'),
    p('ppr-45', 'Угол PPR 45°', 'шт', ['Ø20', 'Ø25', 'Ø32'], '', 'отвод колено уголок'),
    p('ppr-tee', 'Тройник PPR', 'шт', ['Ø20', 'Ø25', 'Ø32']),
    p('ppr-teer', 'Тройник PPR переходной', 'шт', ['25×20×25', '32×20×32', '32×25×32']),
    p('ppr-red', 'Муфта PPR переходная', 'шт', ['25×20', '32×20', '32×25', '40×32'], '', 'переход редукция'),
    p('ppr-fi', 'Муфта PPR комбинированная ВР', 'шт', ['20×½"', '25×½"', '25×¾"', '32×1"'], 'Внутренняя резьба', 'переход резьба внутренняя'),
    p('ppr-mi', 'Муфта PPR комбинированная НР', 'шт', ['20×½"', '25×¾"', '32×1"'], 'Наружная резьба', 'переход резьба наружная'),
    p('ppr-fe', 'Угол PPR комбинированный ВР', 'шт', ['20×½"', '25×½"', '25×¾"'], '', 'уголок резьба'),
    p('ppr-wall', 'Водорозетка PPR', 'шт', ['20×½" ВР', '20×½" НР'], 'Настенный угольник под смеситель; ВР — внутренняя резьба, НР — наружная', 'водоразетка угольник крепление'),
    p('ppr-plank', 'Планка PPR под смеситель', 'шт', ['20×½" ВР', '20×½" НР'], 'Две водорозетки на одной планке; ВР — внутренняя резьба, НР — наружная', 'водорозетка водоразетка двойная сдвоенная комплект настенный'),
    p('ppr-bend', 'Обвод PPR', 'шт', ['Ø20', 'Ø25', 'Ø32'], '', 'скоба обходник'),
    p('ppr-cap', 'Заглушка PPR', 'шт', ['Ø20', 'Ø25', 'Ø32']),
    p('ppr-val', 'Кран шаровой PPR', 'шт', ['Ø20', 'Ø25', 'Ø32']),
    p('ppr-un', 'Муфта PPR разъёмная (американка)', 'шт', ['20×½" ВР', '20×½" НР', '25×¾" ВР', '25×¾" НР', '32×1" ВР', '32×1" НР'], 'ВР — внутренняя резьба, НР — наружная', 'американка разъемная'),
  ]},
  { id: 'mpfit', name: 'Пресс-фитинги для металлопластика', items: [
    p('mp-cpl', 'Пресс-муфта', 'шт', ['16×16', '20×20', '26×26']),
    p('mp-90', 'Пресс-угол 90°', 'шт', ['Ø16', 'Ø20', 'Ø26'], '', 'уголок колено'),
    p('mp-tee', 'Пресс-тройник', 'шт', ['16×16×16', '20×16×20', '20×20×20', '26×20×26']),
    p('mp-fi', 'Пресс-переход ВР', 'шт', ['16×½"', '20×½"', '20×¾"', '26×1"'], 'Внутренняя резьба'),
    p('mp-mi', 'Пресс-переход НР', 'шт', ['16×½"', '20×½"', '20×¾"', '26×1"'], 'Наружная резьба'),
    p('mp-wall', 'Пресс-водорозетка', 'шт', ['16×½"', '20×½"'], '', 'водоразетка угольник'),
    p('mp-plank', 'Пресс-планка под смеситель', 'шт', ['16×½"', '20×½"'], 'Две водорозетки на одной планке', 'водорозетка водоразетка двойная сдвоенная комплект настенный'),
    p('euro', 'Евроконус для коллектора', 'шт', ['16×¾"', '20×¾"'], 'Для PE-X и металлопластика', 'фитинг коллекторный'),
  ]},
  { id: 'thread', name: 'Резьбовые фитинги', items: [
    p('th-cpl', 'Муфта латунная ВР-ВР', 'шт', T),
    p('th-nip', 'Ниппель латунный НР-НР', 'шт', T, '', 'бочонок'),
    p('th-red', 'Переходник латунный ВР-НР', 'шт', ['½"×¾"', '¾"×½"', '1"×¾"'], '', 'переход'),
    p('th-90f', 'Угольник латунный ВР-ВР', 'шт', T, '', 'уголок колено'),
    p('th-90m', 'Угольник латунный ВР-НР', 'шт', T, '', 'уголок колено'),
    p('th-tee', 'Тройник латунный ВР', 'шт', T),
    p('th-un', 'Сгон-американка прямой', 'шт', T, '', 'американка сгон'),
    p('th-un90', 'Сгон-американка угловой', 'шт', T, '', 'американка сгон'),
    p('th-ext', 'Удлинитель резьбы', 'шт', ['½" 10 мм', '½" 20 мм', '½" 30 мм', '½" 50 мм'], '', 'удлинитель'),
    p('th-cap', 'Заглушка латунная ВР', 'шт', T),
    p('th-plug', 'Пробка латунная НР', 'шт', T),
  ]},
  { id: 'valves', name: 'Запорная арматура', items: [
    p('v-ff', 'Кран шаровой полнопроходной ВР-ВР', 'шт', ['½"', '¾"', '1"', '1¼"'], '', 'вентиль кран'),
    p('v-fm', 'Кран шаровой ВР-НР', 'шт', T, '', 'вентиль кран'),
    p('v-un', 'Кран шаровой с американкой', 'шт', ['½"', '¾"']),
    p('v-ang', 'Кран шаровой угловой для подводки', 'шт', ['½"×½"', '½"×⅜"'], 'Под бачок, смеситель', 'кран бачок унитаз'),
    p('v-wm', 'Кран для стиральной машины', 'шт', ['½"×¾"'], 'Со штуцером под шланг', 'стиралка посудомойка'),
    p('v-nut', 'Кран шаровой с накидной гайкой', 'шт', T, 'ВР × накидная гайка', 'накидная гайка полусгон под счётчик'),
    p('v-chk', 'Клапан обратный', 'шт', T),
    p('v-flt', 'Фильтр сетчатый косой', 'шт', T, 'Грубой очистки', 'грязевик фильтр'),
    p('v-prv', 'Редуктор давления', 'шт', ['½"', '¾"'], '', 'регулятор давления'),
  ]},
  { id: 'meter', name: 'Учёт и коллекторы', items: [
    p('m-cnt', 'Счётчик воды ½"', 'шт', ['ХВС', 'ГВС'], 'С комплектом присоединения', 'водомер счетчик'),
    p('m-col', 'Коллектор с кранами ¾"×½"', 'шт', ['2 вых.', '3 вых.', '4 вых.'], '', 'гребенка гребёнка распределитель'),
    p('m-flt', 'Фильтр магистральный 10"', 'шт', ['½"', '¾"'], 'Колба под картридж', 'фильтр тонкой очистки колба'),
    p('m-cart', 'Картридж для фильтра 10"', 'шт', ['вспененный', 'нитяной', 'угольный']),
    p('m-man', 'Манометр 0–10 бар ¼"', 'шт', [], '', 'давление'),
  ]},
  { id: 'sewer', name: 'Канализация', items: [
    p('s-pipe', 'Труба канализационная ПП', 'шт', ['Ø32×250', 'Ø32×500', 'Ø32×1000', 'Ø50×250', 'Ø50×500', 'Ø50×1000', 'Ø50×2000', 'Ø110×250', 'Ø110×500', 'Ø110×1000', 'Ø110×2000'], 'Длина в мм', 'канализация фановая'),
    p('s-45', 'Отвод канализационный 45°', 'шт', ['Ø32', 'Ø50', 'Ø110'], '', 'колено угол'),
    // id «s-87» сохранён, чтобы старые списки не потеряли позицию; в поиске «87» тоже находит
    p('s-87', 'Отвод канализационный 90°', 'шт', ['Ø32', 'Ø50', 'Ø110'], '', 'колено угол 87'),
    p('s-t45', 'Тройник канализационный 45°', 'шт', ['32×32', '50×32', '50×50', '110×50', '110×110'], '', 'косой'),
    p('s-t87', 'Тройник канализационный 90°', 'шт', ['32×32', '50×32', '50×50', '110×50', '110×110'], '', 'прямой 87'),
    p('s-x', 'Крестовина канализационная', 'шт', ['110×110×110', '110×50×50']),
    p('s-red', 'Переход канализационный', 'шт', ['50×32', '110×50'], '', 'редукция эксцентрик'),
    p('s-rev', 'Ревизия', 'шт', ['Ø50', 'Ø110'], '', 'лючок прочистка'),
    p('s-cap', 'Заглушка канализационная', 'шт', ['Ø32', 'Ø50', 'Ø110']),
    p('s-cuff', 'Манжета переходная на чугун', 'шт', ['72×50', '123×110'], '', 'уплотнитель резинка'),
    p('s-wc', 'Гофра для унитаза', 'шт', ['Ø110'], '', 'фановая труба'),
    p('s-air', 'Аэратор канализационный', 'шт', ['Ø50', 'Ø110'], '', 'вакуумный клапан'),
  ]},
  { id: 'hoses', name: 'Подводка и сифоны', items: [
    p('h-flex', 'Подводка гибкая для воды ½" ВР-ВР', 'шт', ['30 см', '40 см', '50 см', '60 см', '80 см', '100 см'], '', 'шланг гибкий'),
    p('h-mix', 'Подводка для смесителя М10×½"', 'шт', ['40 см', '50 см', '60 см'], '', 'шланг гибкий смеситель'),
    p('h-sink', 'Сифон для раковины', 'шт', ['бутылочный', 'трубный']),
    p('h-kit', 'Сифон для мойки', 'шт', ['одинарный', 'двойной'], 'С отводом под стиральную машину'),
    p('h-bath', 'Сифон для ванны (обвязка)', 'шт', ['простой', 'полуавтомат', 'автомат'], '', 'обвязка'),
    p('h-wm', 'Шланг сливной для стиральной машины', 'шт', ['1,5 м', '2 м', '3 м']),
    p('h-drain', 'Трап душевой Ø50', 'шт', ['горизонтальный', 'вертикальный'], '', 'трап слив'),
    p('h-tank', 'Арматура для бачка унитаза', 'компл', ['нижняя подводка', 'боковая подводка'], '', 'бачок поплавок'),
  ]},
  { id: 'fixtures', name: 'Сантехприборы', items: [
    p('f-ms', 'Смеситель для раковины', 'шт', []),
    p('f-mk', 'Смеситель для кухни', 'шт', []),
    p('f-mb', 'Смеситель для ванны с душем', 'шт', []),
    p('f-shw', 'Душевая система', 'компл', []),
    p('f-wc', 'Унитаз-компакт', 'шт', []),
    p('f-inst', 'Инсталляция для подвесного унитаза', 'компл', [], '', 'рама'),
    p('f-btn', 'Кнопка смыва', 'шт', []),
    p('f-basin', 'Раковина', 'шт', []),
    p('f-towel', 'Полотенцесушитель водяной', 'шт', ['500×500', '600×500', '800×500'], '', 'змеевик'),
  ]},
  { id: 'heat', name: 'Отопление', items: [
    p('r-bim', 'Радиатор биметаллический 500 мм', 'шт', ['4 секц.', '6 секц.', '8 секц.', '10 секц.', '12 секц.'], '', 'батарея'),
    p('r-kit', 'Комплект подключения радиатора', 'компл', ['½"', '¾"'], 'Пробки, заглушка, кран Маевского', 'футорки'),
    p('r-br', 'Кронштейн для радиатора', 'шт', ['угловой', 'штыревой']),
    p('r-val', 'Кран радиаторный', 'шт', ['прямой ½"', 'угловой ½"', 'прямой ¾"', 'угловой ¾"'], '', 'вентиль'),
    p('r-th', 'Термоголовка M30×1,5', 'шт', [], '', 'термостат'),
    p('r-may', 'Кран Маевского', 'шт', ['½"', '¾"'], '', 'воздушник'),
    p('r-air', 'Воздухоотводчик автоматический', 'шт', ['⅜"', '½"'], '', 'воздушник'),
  ]},
  { id: 'fix', name: 'Крепёж и расходники', items: [
    p('c-clip', 'Клипса для трубы', 'шт', ['Ø16', 'Ø20', 'Ø25', 'Ø32'], '', 'крепление держатель'),
    p('c-ktr', 'Крепёж трубный (КТР)', 'шт', ['Ø16', 'Ø20', 'Ø25', 'Ø32', 'Ø40', 'Ø50', 'Ø110'], '', 'ктр крепеж трубный кронштейн держатель'),
    p('c-clamp', 'Хомут с резиновым уплотнением', 'шт', ['½" (20–23)', '¾" (25–28)', '1" (32–35)', 'Ø50', 'Ø110'], '', 'хомут'),
    p('c-rod', 'Шпилька М8', 'шт', ['80 мм', '100 мм', '120 мм']),
    p('c-dow', 'Дюбель-гвоздь', 'уп', ['6×40', '6×60']),
    p('c-flax', 'Лён сантехнический', 'шт', ['100 г', '200 г'], '', 'пакля'),
    p('c-paste', 'Паста уплотнительная', 'шт', ['70 г', '250 г']),
    p('c-fum', 'ФУМ-лента', 'шт', ['19 мм × 15 м'], '', 'фум'),
    p('c-thr', 'Нить уплотнительная', 'шт', ['50 м', '150 м']),
    p('c-sil', 'Герметик силиконовый санитарный', 'шт', ['белый', 'прозрачный'], '', 'силикон'),
    p('c-foam', 'Пена монтажная 750 мл', 'шт', []),
    p('c-wc', 'Крепление для унитаза', 'компл', ['к полу', 'к стене'], 'Дюбели, шурупы, шайбы, заглушки', 'крепёж унитаза дюбель шуруп'),
  ]},
  { id: 'insul', name: 'Изоляция', items: [
    p('i-pe', 'Теплоизоляция трубная, вспененный ПЭ', 'м', ['22×6', '28×9', '35×9', '54×9', '110×9'], 'Внутр. диаметр × толщина', 'утеплитель энергофлекс'),
  ]},
];
const OWN = { id: 'own', name: 'Свои позиции' };
const GROUP_ORDER = CATALOG.map(g => g.id).concat(OWN.id);
const GROUP_NAME = Object.fromEntries(CATALOG.map(g => [g.id, g.name]).concat([[OWN.id, OWN.name]]));
const PARTS = [];
CATALOG.forEach(g => g.items.forEach(it => { it.group = g.id; PARTS.push(it); }));
const PART_BY_ID = Object.fromEntries(PARTS.map(x => [x.id, x]));
const UNITS = ['шт', 'м', 'компл', 'уп', 'кг', 'л'];
const INT_UNITS = { 'шт': 1, 'компл': 1, 'уп': 1, 'точка': 1 };
const PRESETS = { 'м': [1, 2, 4, 6, 10, 25, 50], 'шт': [1, 2, 4, 6, 10, 20], 'час': [1, 2, 3, 4, 6, 8] };

/* ---------- Количество и позиции ---------- */
const MAX_QTY = 99999;
const keyOf = (pid, size) => pid + '|' + (size || '');
const fmtQty = q => String(Math.round(q * 100) / 100).replace('.', ',');
function parseQty(s, unit) {
  let n = parseFloat(String(s).replace(',', '.').replace(/[^\d.]/g, ''));
  if (!isFinite(n) || n < 0) n = 0;
  n = INT_UNITS[unit] ? Math.round(n) : Math.round(n * 100) / 100;
  return Math.min(n, MAX_QTY);
}
const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c); };
// Единицы полным словом склоняются по числу: «2 часа», «5 точек», с дробью — «1,5 часа».
// Сокращения (шт, м, компл…) не меняются
const UNIT_FORMS = { 'час': ['час', 'часа', 'часов'], 'точка': ['точка', 'точки', 'точек'] };
function unitFor(n, unit) {
  const f = UNIT_FORMS[unit];
  if (!f) return unit;
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? plural(r, f[0], f[1], f[2]) : f[1];
}
const qtyUnit = (n, unit) => fmtQty(n) + ' ' + unitFor(n, unit);
// «Цена за точку», «За точку»
const unitPer = unit => (unit === 'точка' ? 'точку' : unit);
const fullName = it => it.name + (it.size ? ' ' + it.size : '');
const findItem = (items, pid, size) => items.find(i => i.key === keyOf(pid, size));
const groupOf = i => i.group || (PART_BY_ID[i.pid] && PART_BY_ID[i.pid].group) || OWN.id;
// Список по группам в порядке каталога, внутри группы — в порядке добавления (поле at)
function sortedGroups(items) {
  const by = {};
  items.forEach(i => { const g = groupOf(i); (by[g] = by[g] || []).push(i); });
  return GROUP_ORDER.filter(g => by[g]).map(g => ({ id: g, name: GROUP_NAME[g] || 'Прочее', items: by[g].sort((a, b) => (a.at || 0) - (b.at || 0)) }))
    .concat(Object.keys(by).filter(g => !GROUP_NAME[g]).map(g => ({ id: g, name: 'Прочее', items: by[g] })));
}

/* ---------- Окно детали ---------- */
// Какой размер открыть: заданный (правка из списка), первый уже добавленный или первый по каталогу
function initialSize(part, items, lockedSize, tapped) {
  if (lockedSize !== undefined) return lockedSize;
  if (part.sizes.includes(tapped)) return tapped; // в каталоге нажали прямо на размер
  const inList = part.sizes.find(s => findItem(items, part.id, s));
  return inList !== undefined ? inList : part.sizes[0];
}
// Что показать в форме для размера: сохранённые количество и примечание или «1» и пусто
function formFor(items, pid, size) {
  const e = findItem(items, pid, size);
  return { qty: e ? fmtQty(e.qty) : '1', note: e ? e.note || '' : '' };
}
// Переключение размера: введённое для прежнего размера запоминается до закрытия окна,
// для нового берётся черновик, а если его нет — сохранённое в списке
function switchSize(drafts, from, form, to, items, pid) {
  const next = Object.assign({}, drafts, { [from]: form });
  return { drafts: next, form: next[to] || formFor(items, pid, to) };
}
// Главная кнопка и «Убрать из списка» (таблица ТР-1 чек-листа)
function qtyForm(part, items, size, qtyText, readOnly) {
  const existing = !!findItem(items, part.id, size);
  const n = parseQty(qtyText, part.unit);
  return {
    existing, n,
    canSave: !readOnly && n > 0,
    label: (existing ? 'Сохранить' : 'Добавить в список') + ' · ' + qtyUnit(n, part.unit),
  };
}

/* ---------- Каталог ---------- */
// Строка каталога: какие размеры подсвечены и что написать справа (таблица ТР-3 чек-листа)
function rowState(part, items) {
  const got = items.filter(i => i.pid === part.id);
  const single = got.length === 1 && part.sizes.length === 1 ? got[0] : null;
  return {
    onSizes: new Set(got.map(g => g.size)),
    badge: !got.length ? null : single ? qtyUnit(single.qty, part.unit) : got.length + ' поз.',
  };
}

/* ---------- Изменение списка ---------- */
// Добавить, изменить или убрать (qty ≤ 0) позицию. Изменённая позиция остаётся на своём месте
// в группе (поле at не меняется) и сохраняет примечание, если новое не передано (кнопки «+» и «−»)
function applyItem(items, entry, qty, note, now) {
  const key = keyOf(entry.pid, entry.size);
  const old = items.find(i => i.key === key);
  const rest = items.filter(i => i.key !== key);
  if (qty <= 0) return rest;
  const item = Object.assign({}, old || {}, entry, { key, qty, at: old ? old.at : now });
  if (note !== undefined) item.note = note;
  return rest.concat(item);
}
// «Вернуть» после удаления: позиция встаёт на прежнее место с прежними количеством и примечанием.
// index — где она стояла в списке: важно, когда у соседей одинаковое время добавления (at), иначе
// при равенстве они поменялись бы местами. Если такую же позицию уже добавили заново — дубля не будет
function restoreItem(items, removed, index) {
  if (items.some(i => i.key === removed.key)) return items;
  const at = index == null ? items.length : Math.max(0, Math.min(index, items.length));
  return items.slice(0, at).concat(removed, items.slice(at));
}
// Кнопки «+» и «−» в списке: шаг 1 для любых единиц, не меньше нуля, не больше предела
const stepQty = (item, delta) => parseQty(Math.max(0, item.qty + delta), item.unit);
// Изменённый объект поднимается в начало: список объектов идёт от последнего изменённого
function bumpJob(list, id, fn, now) {
  const j = list.find(x => x.id === id);
  if (!j) return list;
  return [Object.assign({}, fn(j), { updatedAt: now })].concat(list.filter(x => x.id !== id));
}

/* ---------- Хранение и резервная копия ---------- */
// Размеры, переименованные в каталоге: старый → новый. Раньше в каталоге были только ВР-варианты
const SIZE_RENAMES = {
  'ppr-wall': { '20×½"': '20×½" ВР' },
  'ppr-un': { '20×½"': '20×½" ВР', '25×¾"': '25×¾" ВР', '32×1"': '32×1" ВР' },
};
// Приводит позиции к текущему каталогу: новые размеры, актуальные название/единица/группа.
// Совпавшие после переименования позиции складываются в одну.
function normalizeItems(items) {
  const out = [];
  const byKey = new Map();
  (Array.isArray(items) ? items : []).forEach(i => {
    const part = PART_BY_ID[i.pid];
    if (!part) { out.push(i); return; }
    const size = (SIZE_RENAMES[i.pid] && SIZE_RENAMES[i.pid][i.size]) || i.size;
    const key = keyOf(i.pid, size);
    const ni = Object.assign({}, i, { key, size, name: part.name, unit: part.unit, group: part.group });
    const prev = byKey.get(key);
    if (prev) prev.qty = parseQty(prev.qty + ni.qty, prev.unit);
    else { byKey.set(key, ni); out.push(ni); }
  });
  return out;
}
const normalizeJob = j => Object.assign({ items: [], works: [] }, j, {
  items: normalizeItems(j.items),
  works: Array.isArray(j.works) ? j.works : [],
});
// Пример для первого запуска. updatedAt: 0 — нетронутый пример «старше» любой копии: на новом телефоне
// или после удаления данных «Пример» из резервной копии (возможно, уже переименованный и с работами)
// заменяет свежий пример, а не отбрасывается. Первая правка ставит настоящее время, как у любого объекта
function exampleJob(t) {
  let k = 0; // у каждой позиции своё время добавления — порядок в группе однозначный
  const add = (pid, size, qty, note) => { const pt = PART_BY_ID[pid]; return { key: keyOf(pid, size), pid, name: pt.name, size, unit: pt.unit, group: pt.group, qty, note: note || '', at: t + k++ }; };
  return { id: 'example-1', name: 'Пример: кв. 45, санузел', address: 'Пример — удалите или переименуйте', createdAt: t, updatedAt: 0, works: [], items: [
    add('ppr', 'Ø20', 12), add('ppr-90', 'Ø20', 10), add('ppr-tee', 'Ø20', 4), add('ppr-wall', '20×½" ВР', 4),
    add('v-ff', '½"', 2, 'на вводе ХВС и ГВС'), add('m-cnt', 'ХВС', 1), add('m-cnt', 'ГВС', 1),
    add('s-pipe', 'Ø50×1000', 3), add('s-87', 'Ø50', 4), add('h-flex', '40 см', 2), add('c-fum', '19 мм × 15 м', 2),
  ] };
}
// Объекты из файла копии или null, если это не копия Сантехкомплекта
function backupJobs(data) {
  const incoming = Array.isArray(data) ? data : data && data.jobs;
  if (!Array.isArray(incoming) || incoming.some(j => !j || !j.id || !j.name || !Array.isArray(j.items))) return null;
  return incoming;
}
// Слияние по объекту: из копии берём новый объект или более свежую версию; дублей не бывает
function mergeJobs(current, incoming) {
  const map = new Map(current.map(j => [j.id, j]));
  let added = 0, updated = 0;
  incoming.map(normalizeJob).forEach(j => {
    const cur = map.get(j.id);
    if (!cur) { added++; map.set(j.id, j); }
    else if ((j.updatedAt || 0) >= (cur.updatedAt || 0)) { if ((j.updatedAt || 0) > (cur.updatedAt || 0)) updated++; map.set(j.id, j); }
  });
  return { jobs: Array.from(map.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)), added, updated };
}

/* ---------- Работы: свой прайс мастера и работы в объекте ---------- */
// В объекте работы лежат отдельно от деталей (job.works), поэтому заявка в магазин, Excel и метки
// каталога их не видят. Строка работы устроена как позиция списка (pid «w:…», без размера),
// так что для неё работают те же applyItem, restoreItem и stepQty
const WORK_UNITS = ['шт', 'точка', 'м', 'компл', 'час'];
const MAX_PRICE = 9999999;
const w = (n, name, unit) => ({ id: 'w-' + String(n).padStart(2, '0'), name, unit, price: null, updatedAt: 0 });
// Стартовый прайс: типовые работы без цен — мастер проставит свои и удалит лишнее
const DEFAULT_WORKS = [
  w(2, 'Установка смесителя', 'шт'), w(3, 'Замена смесителя', 'шт'),
  w(4, 'Замена сифона', 'шт'), w(5, 'Установка раковины', 'шт'), w(6, 'Установка унитаза', 'шт'),
  w(7, 'Установка инсталляции с унитазом', 'компл'), w(8, 'Установка ванны', 'шт'), w(9, 'Установка душевой кабины', 'шт'),
  w(10, 'Подключение стиральной машины', 'шт'), w(11, 'Подключение посудомоечной машины', 'шт'),
  w(12, 'Установка водонагревателя', 'шт'), w(13, 'Установка счётчика воды', 'шт'), w(14, 'Замена шарового крана', 'шт'),
  w(15, 'Монтаж радиатора отопления', 'шт'), w(16, 'Монтаж полотенцесушителя', 'шт'),
  w(17, 'Разводка водоснабжения', 'точка'), w(18, 'Разводка канализации', 'точка'), w(19, 'Монтаж трубы', 'м'),
  w(20, 'Прочистка канализации', 'шт'), w(21, 'Почасовая работа', 'час'),
];
// Знак валюты — в одном месте: его же показывают подписи полей цены
const CURRENCY = '$';
// Цена: пусто, 0 или мусор — null («договорная»); пробелы и знаки валюты допускаются; до центов
function parsePrice(s) {
  const t = String(s == null ? '' : s).replace(/\s|\$|₽|руб\.?/gi, '').replace(',', '.').replace(/[^\d.]/g, '');
  const n = parseFloat(t);
  if (!isFinite(n) || n <= 0) return null;
  return Math.min(Math.round(n * 100) / 100, MAX_PRICE);
}
// «$1 500», «$1 500,50» — знак перед числом, тысячи через неразрывный пробел; null — «договорная»
function fmtMoney(n) {
  if (n == null) return 'договорная';
  const [i, f] = String(Math.round(n * 100) / 100).split('.');
  return CURRENCY + i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (f ? ',' + f.padEnd(2, '0') : '');
}
// Цена в поле ввода: 1500 → «1500», 1500.5 → «1500,5»; null → пусто
const priceInput = n => (n == null ? '' : String(n).replace('.', ','));
// Строка работы для объекта из записи прайса
const workEntry = (work, price) => ({ pid: 'w:' + work.id, wid: work.id, name: work.name, size: '', unit: work.unit, price });
const lineSum = i => (i.price == null ? null : Math.round(i.qty * i.price * 100) / 100);
// Итог по работам объекта: сумма тех, где цена есть, и сколько договорных
function worksTotal(works) {
  let sum = 0, unpriced = 0;
  (works || []).forEach(i => { const s = lineSum(i); if (s == null) unpriced++; else sum += s; });
  return { sum: Math.round(sum * 100) / 100, unpriced, count: (works || []).length };
}
// «2 шт × $1 500 = $3 000» или «1 шт, цена договорная»
const workLine = i => qtyUnit(i.qty, i.unit) + (i.price == null ? ', цена договорная' : ' × ' + fmtMoney(i.price) + ' = ' + fmtMoney(lineSum(i)));
// Поиск по своему прайсу: все слова запроса, без разницы е/ё и регистра
const fold = s => String(s).toLowerCase().replace(/ё/g, 'е');
function filterWorks(list, q) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return words.length ? list.filter(x => words.every(wd => fold(x.name).includes(wd))) : list;
}
// Запись прайса из копии: только с id, названием и известной единицей
const isWork = x => x && x.id && typeof x.name === 'string' && x.name.trim() && WORK_UNITS.includes(x.unit);
// Слияние прайса из резервной копии: новые работы добавляются, совпавшие по id — более свежая версия
function mergeWorkLists(current, incoming) {
  const map = new Map(current.map(x => [x.id, x]));
  let added = 0, updated = 0;
  (Array.isArray(incoming) ? incoming : []).filter(isWork).forEach(x => {
    const cur = map.get(x.id);
    const item = Object.assign({}, x, { price: x.price == null ? null : parsePrice(x.price) });
    if (!cur) { added++; map.set(x.id, item); }
    else if ((x.updatedAt || 0) > (cur.updatedAt || 0)) { updated++; map.set(x.id, item); }
  });
  return { list: Array.from(map.values()), added, updated };
}
// Текст для клиента: работы с ценами и итог (детали — в заявке магазину, сюда не попадают)
function buildClientText(job, date) {
  const works = job.works || [];
  const t = worksTotal(works);
  const lines = ['Объект: ' + job.name];
  if (job.address) lines.push('Адрес: ' + job.address);
  lines.push('Дата: ' + date, '', 'РАБОТЫ');
  works.slice().sort((a, b) => (a.at || 0) - (b.at || 0)).forEach(i => lines.push('• ' + i.name + ' — ' + workLine(i) + (i.note ? ' (' + i.note + ')' : '')));
  lines.push('');
  if (t.unpriced === t.count) lines.push('Стоимость работ — договорная');
  else lines.push('Итого за работы: ' + fmtMoney(t.sum) + (t.unpriced ? ' + ' + t.unpriced + ' ' + plural(t.unpriced, 'работа', 'работы', 'работ') + ' по договорной цене' : ''));
  return lines.join('\n');
}
// Свой прайс текстом: «• Замена смесителя — $1 500 / шт»
function buildPriceListText(list) {
  return ['Прайс на работы', ''].concat(list.map(x => '• ' + x.name + ' — ' + (x.price == null ? 'договорная' : fmtMoney(x.price) + ' / ' + x.unit))).join('\n');
}

/* ---------- Пин-код при входе ---------- */
// «Замок от детей»: не даёт случайно открыть списки. Не защита от взрослого с компьютером —
// данные всё равно лежат в браузере. Сам пин не хранится: только отпечаток PBKDF2 со случайной солью
const PIN_LEN = 4;
const PIN_LOCK_AFTER = 10 * 60 * 1000; // свернули дольше — при возврате снова пин
const PIN_MAX_TRIES = 5;               // столько неверных подряд — и пауза
const PIN_PAUSE = 30 * 1000;
const PIN_ITER = 100000;
const isPin = s => new RegExp('^\\d{' + PIN_LEN + '}$').test(String(s));
// Запереть ли при запуске: пин есть, а в этом сеансе ещё не открывали — или открыли, но свернули надолго
function pinLockedOnStart({ hasPin, unlocked, hiddenAt, now }) {
  if (!hasPin) return false;
  if (!unlocked) return true;
  return hiddenAt != null && now - hiddenAt >= PIN_LOCK_AFTER;
}
const pinLockedOnReturn = (hiddenAt, now) => hiddenAt != null && now - hiddenAt >= PIN_LOCK_AFTER;
// Неверный пин: считаем попытки; на пятой — пауза, счётчик с нуля
function pinFail(tries, now) {
  const fails = ((tries && tries.fails) || 0) + 1;
  return fails >= PIN_MAX_TRIES ? { fails: 0, until: now + PIN_PAUSE } : { fails, until: (tries && tries.until) || 0 };
}
// Сколько секунд ещё ждать (0 — можно вводить)
const pinWait = (tries, now) => Math.max(0, Math.ceil((((tries && tries.until) || 0) - now) / 1000));
const toHex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
const newSalt = () => toHex(globalThis.crypto.getRandomValues(new Uint8Array(16)));
async function hashPin(pin, salt) {
  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bits = await globalThis.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: PIN_ITER }, key, 256);
  return toHex(bits);
}
// Запись для хранения: { v, salt, hash } — без самого пина
async function makePinRecord(pin, salt) {
  const s = salt || newSalt();
  return { v: 1, salt: s, hash: await hashPin(pin, s) };
}
async function checkPin(pin, record) {
  if (!record || !isPin(pin)) return false;
  return (await hashPin(pin, record.salt)) === record.hash;
}

/* ---------- День рождения главного пользователя: поздравление при запуске ---------- */
const BIRTHDAY = { month: 11, day: 9 }; // 9 ноября, каждый год
// Весь день по часам телефона
function isBirthday(date) {
  return date.getMonth() + 1 === BIRTHDAY.month && date.getDate() === BIRTHDAY.day;
}

/* ---------- Схема разводки: комнаты, приборы у стен, трубы ---------- */
// Все размеры — в мм, координаты общие для всех комнат. Хранится в объекте: job.scheme
// off — на каком расстоянии от стены рисуется труба: линии идут рядом и не сливаются
const PIPE_KINDS = {
  cold: { name: 'Холодная', off: 50, sizes: ['Ø20', 'Ø16', 'Ø25', 'Ø32'] },
  hot: { name: 'Горячая', off: 130, sizes: ['Ø20', 'Ø16', 'Ø25', 'Ø32'] },
  sewer: { name: 'Канализация', off: 210, sizes: ['Ø50', 'Ø32', 'Ø110'] },
};
// w — ширина вдоль стены, d — глубина, c — где выводы относительно середины прибора.
// out: вывод → [сдвиг от c, высота от пола]; у стояка высоты нет — труба выходит сразу
// на уровне прокладки, а выводы стоят наискосок, чтобы трубы и вдоль одной, и вдоль другой стены не сливались
const FIXTURES = {
  riser: { name: 'Стояк', w: 300, d: 300, c: 0, out: { cold: [-100, null], hot: [-20, null], sewer: [60, null] } },
  sink: { name: 'Раковина', w: 600, d: 450, c: 0, out: { hot: [-75, 550], cold: [75, 550], sewer: [0, 500] } },
  bath: { name: 'Ванна', w: 1700, d: 700, c: -600, out: { hot: [-75, 750], cold: [75, 750], sewer: [0, 50] } },
  shower: { name: 'Душ', w: 900, d: 900, c: 0, out: { hot: [-75, 1100], cold: [75, 1100], sewer: [0, 0] } },
  toilet: { name: 'Унитаз', w: 400, d: 650, c: 0, out: { cold: [150, 200], sewer: [0, 180] } },
  washer: { name: 'Стиралка', w: 600, d: 600, c: 0, out: { cold: [100, 750], sewer: [-100, 600] } },
  kitchen: { name: 'Мойка', w: 800, d: 600, c: 0, out: { hot: [-75, 550], cold: [75, 550], sewer: [0, 500] } },
  boiler: { name: 'Бойлер', w: 450, d: 450, c: 0, out: { hot: [-50, 1200], cold: [50, 1200] } },
};
const SCHEME_RESERVE = 10; // запас на трубу, %
const ROOM_NAMES = ['Ванная', 'Туалет', 'Кухня', 'Коридор', 'Котельная', 'Комната'];
const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const round10 = v => Math.round(v / 10) * 10;
const rectPts = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
// gap — толщина перегородки: на таком расстоянии комнаты прилипают друг к другу
const emptyScheme = () => ({ v: 2, run: { water: 100, sewer: 50 }, gap: 100, rooms: [], fixtures: [], pipes: [] });
// Первая проба хранила одну прямоугольную комнату, а место прибора — номером стены
function migrateScheme(s) {
  if (!s || s.v === 2) return s || null;
  const { w, h } = s.room, at = { top: p => ({ x: p, y: 0 }), bottom: p => ({ x: p, y: h }), left: p => ({ x: 0, y: p }), right: p => ({ x: w, y: p }) };
  return Object.assign(emptyScheme(), { run: s.run, rooms: [{ id: 'r1', name: 'Комната', pts: rectPts(0, 0, w, h) }], pipes: s.pipes,
    fixtures: s.fixtures.map(f => { const n = Object.assign({}, f, { room: 'r1' }, at[f.side](f.pos)); delete n.pos; return n; }) });
}

/* Комнаты. Контур — углы по часовой стрелке, все стены вдоль осей, поэтому сторона стены видна по ее направлению */
function wallsOf(room) {
  const pts = room.pts;
  return pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length], flat = a.y === b.y;
    return { i, a, b, flat, len: Math.abs(a.x - b.x) + Math.abs(a.y - b.y), side: flat ? (b.x > a.x ? 'top' : 'bottom') : (b.y > a.y ? 'right' : 'left'),
      at: flat ? a.y : a.x, lo: flat ? Math.min(a.x, b.x) : Math.min(a.y, b.y), hi: flat ? Math.max(a.x, b.x) : Math.max(a.y, b.y) };
  });
}
const nearestOnSeg = (p, [a, b]) => ({ x: clampTo(p.x, Math.min(a.x, b.x), Math.max(a.x, b.x)), y: clampTo(p.y, Math.min(a.y, b.y), Math.max(a.y, b.y)) });
const wallDist = (p, w) => dist(p, nearestOnSeg(p, [w.a, w.b]));
// Насколько точка внутри от стены (вглубь комнаты)
const inward = (p, w) => ({ top: p.y - w.at, bottom: w.at - p.y, left: p.x - w.at, right: w.at - p.x })[w.side];
function inRoom(room, p) {
  const walls = wallsOf(room);
  if (walls.some(w => wallDist(p, w) < 1)) return true;
  return walls.filter(w => !w.flat && w.at > p.x && p.y >= w.lo && p.y < w.hi).length % 2 === 1;
}
// Убирает повторы и точки на прямой, в том числе «усы» — возврат по той же стене
function cleanRoom(pts) {
  let out = pts.slice(), i = 0;
  while (out.length > 3 && i < out.length) {
    const a = out[(i + out.length - 1) % out.length], p = out[i], b = out[(i + 1) % out.length];
    if ((a.x === p.x && p.x === b.x) || (a.y === p.y && p.y === b.y) || (p.x === b.x && p.y === b.y)) { out.splice(i, 1); i = 0; } else i++;
  }
  return out;
}
// Контур без самопересечений и слишком коротких стен
function roomOk(room) {
  const w = wallsOf(room), n = w.length;
  if (n < 4 || w.some(q => q.len < 50 || (q.a.x !== q.b.x && q.a.y !== q.b.y))) return false;
  if (w.reduce((s, q) => s + q.a.x * q.b.y - q.b.x * q.a.y, 0) <= 0) return false;
  const box = q => [Math.min(q.a.x, q.b.x), Math.max(q.a.x, q.b.x), Math.min(q.a.y, q.b.y), Math.max(q.a.y, q.b.y)];
  return !w.some((p, i) => w.some((q, j) => {
    if (j <= i + 1 || (i === 0 && j === n - 1)) return false;
    const a = box(p), b = box(q);
    return a[0] <= b[1] && b[0] <= a[1] && a[2] <= b[3] && b[2] <= a[3];
  }));
}
function roomsOverlap(a, b) {
  const cuts = k => Array.from(new Set(a.pts.concat(b.pts).map(p => p[k]))).sort((p, q) => p - q);
  const xs = cuts('x'), ys = cuts('y');
  return xs.slice(1).some((x, i) => ys.slice(1).some((y, j) => { const p = { x: (x + xs[i]) / 2, y: (y + ys[j]) / 2 }; return inRoom(a, p) && inRoom(b, p); }));
}
const roomsFit = rooms => rooms.every(roomOk) && !rooms.some((a, i) => rooms.slice(i + 1).some(b => roomsOverlap(a, b)));
function boundsOf(rooms) {
  const p = rooms.reduce((a, r) => a.concat(r.pts), []), xs = p.map(q => q.x), ys = p.map(q => q.y);
  return { x: Math.min.apply(null, xs), y: Math.min.apply(null, ys), w: Math.max.apply(null, xs) - Math.min.apply(null, xs), h: Math.max.apply(null, ys) - Math.min.apply(null, ys) };
}
const isRect = room => room.pts.length === 4;

/* Приборы: x, y — середина задней стороны на стене, side — у какой стены */
// Ставит прибор на стену указанной стороны рядом с точкой, целиком между углами; corner — почти в углу встает в угол
// Размер прибора: обычный для вида или поправленный мастером
const fixtureW = f => f.w || FIXTURES[f.type].w;
const fixtureD = f => f.d || FIXTURES[f.type].d;
function seatOnWall(w, f, p, corner) {
  const half = fixtureW(f) / 2, c = w.flat ? p.x : p.y;
  let q = half * 2 >= w.len ? (w.lo + w.hi) / 2 : clampTo(round10(c), w.lo + half, w.hi - half);
  if (corner && half * 2 < w.len) q = q - w.lo - half <= 100 ? w.lo + half : w.hi - half - q <= 100 ? w.hi - half : q;
  return Object.assign({ side: w.side }, w.flat ? { x: q, y: w.at } : { x: w.at, y: q });
}
const nearestWall = (walls, p) => walls.slice().sort((a, b) => wallDist(p, a) - wallDist(p, b))[0];
function fixtureBox(f) {
  const a = fixturePoint(f, -fixtureW(f) / 2, 0), b = fixturePoint(f, fixtureW(f) / 2, fixtureD(f));
  return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) };
}
// Бойлер висит, стояк бывает за унитазом, раковина — над стиралкой: им можно стоять на одном месте
const SHARED = ['riser', 'boiler'];
const canShare = (a, b) => SHARED.includes(a) || SHARED.includes(b) || (a !== b && ['sink', 'washer'].includes(a) && ['sink', 'washer'].includes(b));
// Что мешает прибору: null — стоит нормально, { wall } — не помещается в комнате, { other } — место занято
function fixtureClash(s, f) {
  const room = s.rooms.find(r => r.id === f.room), b = fixtureBox(f);
  const cut = wallsOf(room).some(w => (w.flat ? w.at > b.y0 + 1 && w.at < b.y1 - 1 && w.lo < b.x1 - 1 && w.hi > b.x0 + 1 : w.at > b.x0 + 1 && w.at < b.x1 - 1 && w.lo < b.y1 - 1 && w.hi > b.y0 + 1));
  if (cut || !inRoom(room, { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 })) return { wall: true };
  const other = s.fixtures.find(q => {
    if (q.id === f.id || q.room !== f.room || canShare(q.type, f.type)) return false;
    const c = fixtureBox(q);
    return b.x0 < c.x1 - 1 && b.x1 > c.x0 + 1 && b.y0 < c.y1 - 1 && b.y1 > c.y0 + 1;
  });
  return other ? { other } : null;
}
const BATH_W = [1700, 1600, 1500, 1400, 1200];
// Место для прибора рядом с точкой p. Касание: ближе всего к p сам прибор; from — прибор тянут, и p — где должна быть
// его середина. Из мест, где он помещается, берется ближайшее, но не намного дальше желаемого: иначе он прыгал бы
// через всю комнату. Тогда возвращается желаемое место и clash. Своей стены прибор держится чуть крепче
// Новая ванна (без id или auto) берет наибольший размер, который встает
function placeFixture(s, f, p, from) {
  const here = s.rooms.find(r => inRoom(r, p)), rooms = here && !from ? [here] : s.rooms;
  const look = g => {
    const half = fixtureW(g) / 2;
    let want = null, good = null;
    rooms.forEach(room => wallsOf(room).forEach(w => {
      const c = w.flat ? p.x : p.y, at = q => Object.assign({ room: room.id }, g.w ? { w: g.w } : null, seatOnWall(w, g, w.flat ? { x: q } : { y: q }, true));
      // Лучшее место у стены — напротив точки или вплотную к тому, что мешает: к соседу или выступу
      const edges = s.fixtures.filter(q => q.id !== g.id && q.room === room.id).map(fixtureBox).reduce((l, q) => l.concat(w.flat ? [q.x0, q.x1] : [q.y0, q.y1]), wallsOf(room).filter(q => q.flat !== w.flat).map(q => q.at));
      const list = [at(c)].concat(edges.reduce((l, q) => l.concat(q - half, q + half), []).filter(q => q >= w.lo + half && q <= w.hi - half).map(q => Object.assign(at(c), w.flat ? { x: q } : { y: q })));
      const own = from && from.room === room.id && from.side === w.side && (w.flat ? from.y : from.x) === w.at;
      list.forEach(q => {
        const full = Object.assign({}, g, q), b = fixtureBox(full), mid = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
        const cost = (from ? dist(p, mid) : dist(p, { x: clampTo(p.x, b.x0, b.x1), y: clampTo(p.y, b.y0, b.y1) }) + dist(p, mid) * .3 + wallDist(p, w) * .3) - (own ? 60 : 0);
        if (!want || cost < want.cost) want = { cost, at: q, full };
        if ((!good || cost < good.cost) && !fixtureClash(s, full)) good = { cost, at: q };
      });
    }));
    return good && good.cost - want.cost <= (from ? 500 : 300) ? good.at : Object.assign({ clash: fixtureClash(s, want.full) }, want.at);
  };
  const sizes = f.type === 'bath' && (!f.id || f.auto) ? BATH_W.map(w => Object.assign({}, f, { w })) : [f];
  let first = null;
  for (const g of sizes) { const at = look(g); if (!at.clash) return at; first = first || at; }
  return first;
}
// Куда поставить новый прибор: свободное место у стены целиком внутри видимой части плана (view), ближе к ее середине.
// Лучше не поверх стояка, бойлера и труб; стояк — ближе к углу. Нет места — null
function freePlace(s, type, view) {
  const mid = { x: (view.x0 + view.x1) / 2, y: (view.y0 + view.y1) / 2 }, pipes = s.pipes.reduce((a, p) => a.concat(segsOf(p.pts)), []);
  const hits = (b, x0, x1, y0, y1) => b.x0 < x1 - 1 && b.x1 > x0 + 1 && b.y0 < y1 - 1 && b.y1 > y0 + 1;
  let best = null;
  for (const w0 of type === 'bath' ? BATH_W : [0]) {
    const f = w0 ? { type, w: w0 } : { type }, half = fixtureW(f) / 2;
    s.rooms.forEach(room => wallsOf(room).filter(w => w.len >= half * 2).forEach(w => {
      for (let q = w.lo + half; ; q = Math.min(q + 100, w.hi - half)) {
        const at = Object.assign({ room: room.id, side: w.side }, w0 ? { w: w0 } : null, w.flat ? { x: q, y: w.at } : { x: w.at, y: q }), full = Object.assign({}, f, at), b = fixtureBox(full);
        if (b.x0 >= view.x0 && b.x1 <= view.x1 && b.y0 >= view.y0 && b.y1 <= view.y1 && !fixtureClash(s, full)) {
          const over = s.fixtures.filter(o => { const c = fixtureBox(o); return hits(b, c.x0, c.x1, c.y0, c.y1); }).length, cross = pipes.filter(([m, n]) => hits(b, Math.min(m.x, n.x) - 2, Math.max(m.x, n.x) + 2, Math.min(m.y, n.y) - 2, Math.max(m.y, n.y) + 2)).length;
          const cost = over * 20000 + cross * 5000 + dist(mid, { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }) + (type === 'riser' ? Math.min(q - half - w.lo, w.hi - half - q) * 10 : 0);
          if (!best || cost < best.cost) best = { cost, at };
        }
        if (q >= w.hi - half) break;
      }
    }));
    if (best) return best.at;
  }
  return null;
}
// Стена, у которой стоит прибор
const wallOf = (room, f) => { const all = wallsOf(room), same = all.filter(w => w.side === f.side); return nearestWall(same.length ? same : all, f); };
// Точка прибора (u вдоль стены, v вглубь комнаты) → точка плана
function fixturePoint(f, u, v) {
  if (f.side === 'top') return { x: f.x + u, y: f.y + v };
  if (f.side === 'bottom') return { x: f.x - u, y: f.y - v };
  if (f.side === 'left') return { x: f.x + v, y: f.y - u };
  return { x: f.x - v, y: f.y + u };
}
// Выводы прибора: { kind, x, y, h }. f.h — высоты, поправленные мастером, f.flip — слив с другой стороны
function fixtureOutlets(f) {
  // Слив ванны на том же расстоянии от края, какой бы длины она ни была
  const t = FIXTURES[f.type], c0 = t.c && t.c + (t.w - fixtureW(f)) / 2, c = f.flip ? -c0 : c0;
  return Object.keys(t.out).map(kind => {
    const [shift, h] = t.out[kind], p = fixturePoint(f, c + shift, PIPE_KINDS[kind].off);
    return { f: f.id, type: f.type, kind, x: p.x, y: p.y, h: h != null && f.h && f.h[kind] != null ? f.h[kind] : h };
  });
}
const schemeOutlets = s => s.fixtures.reduce((a, f) => a.concat(fixtureOutlets(f)), []);

/* Трубы: точки ломаной, отрезки только вдоль осей */
const segsOf = pts => pts.slice(1).map((b, i) => [pts[i], b]);
const segLen = ([a, b]) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const pipeLen = pts => segsOf(pts).reduce((n, g) => n + segLen(g), 0);
// Куда попал палец: вывод прибора, труба того же вида (врезка), линия вдоль стены или свободное место.
// from — предыдущая точка трубы: рядом с ней по одной из осей линия выравнивается; tol — радиус прилипания
function snapPoint(s, kind, p, from, tol) {
  const same = q => from && dist(q, from) < 1;
  const best = list => list.map(q => Object.assign(q, { dd: dist(p, q) })).filter(q => q.dd <= tol && !same(q)).sort((a, b) => a.dd - b.dd)[0];
  const outlet = best(schemeOutlets(s).filter(o => o.kind === kind));
  if (outlet) return { x: outlet.x, y: outlet.y, on: 'outlet' };
  const pipe = best(s.pipes.filter(q => q.kind === kind).reduce((a, q) => a.concat(segsOf(q.pts)), []).map(g => {
    const q = nearestOnSeg(p, g);
    // Врезка ровно напротив предыдущей точки, если она почти напротив
    if (from && g[0].y === g[1].y && Math.abs(from.x - q.x) <= tol) q.x = nearestOnSeg(from, g).x;
    if (from && g[0].x === g[1].x && Math.abs(from.y - q.y) <= tol) q.y = nearestOnSeg(from, g).y;
    return q;
  }));
  if (pipe) return { x: pipe.x, y: pipe.y, on: 'pipe' };
  const off = PIPE_KINDS[kind].off, room = s.rooms.find(r => inRoom(r, p)), walls = room ? wallsOf(room) : [];
  const axis = (v, across, prev, flat) => {
    if (prev != null && Math.abs(v - prev) <= tol) return prev;
    const w = walls.filter(q => q.flat === flat && across >= q.lo - off && across <= q.hi + off && inward(p, q) >= -1 && inward(p, q) <= off + tol)
      .sort((a, b) => inward(p, a) - inward(p, b))[0];
    return w ? w.at + (w.side === 'top' || w.side === 'left' ? off : -off) : Math.round(v / 50) * 50;
  };
  return { x: axis(p.x, p.y, from && from.x, false), y: axis(p.y, p.x, from && from.y, true), on: 'free' };
}
// Путь от a до b только вдоль осей. Не на одной линии — добавляется угол; из двух возможных берется тот,
// при котором труба идет ближе к стенам и не выходит из комнат
function routePipe(rooms, a, b) {
  if (a.x === b.x || a.y === b.y) return [b];
  const walls = rooms.map(wallsOf);
  const cost = pts => segsOf(pts).reduce((n, g) => {
    const flat = g[0].y === g[1].y, steps = Math.max(1, Math.round(segLen(g) / 100));
    for (let i = 0; i < steps; i++) {
      const t = (i + .5) / steps, p = { x: g[0].x + (g[1].x - g[0].x) * t, y: g[0].y + (g[1].y - g[0].y) * t }, r = rooms.findIndex(q => inRoom(q, p));
      const near = r < 0 ? [] : walls[r].filter(w => w.flat === flat && (flat ? p.x : p.y) >= w.lo && (flat ? p.x : p.y) <= w.hi).map(w => Math.abs(w.at - (flat ? p.y : p.x)));
      n += segLen(g) / steps * (near.length ? Math.min.apply(null, near) : 5000);
    }
    return n;
  }, 0);
  const c1 = { x: b.x, y: a.y }, c2 = { x: a.x, y: b.y };
  return [cost([a, c1, b]) <= cost([a, c2, b]) ? c1 : c2, b];
}
// Убирает повторы и лишние точки на прямой
function cleanPts(pts) {
  const out = [];
  pts.forEach(p => {
    const n = out.length, a = out[n - 1], b = out[n - 2];
    if (a && a.x === p.x && a.y === p.y) return;
    if (b && ((a.x === b.x && p.x === a.x) || (a.y === b.y && p.y === a.y)) && pipeLen([b, a, p]) === pipeLen([b, p])) out.pop();
    out.push({ x: p.x, y: p.y });
  });
  return out;
}

/* Правки, при которых трубы едут за приборами и стенами */
// К каким выводам подключены концы каждой трубы
const linksOf = s => { const outs = schemeOutlets(s), find = (p, kind) => outs.find(o => o.kind === kind && dist(o, p) < 1); return s.pipes.map(p => [find(p.pts[0], p.kind), find(p.pts[p.pts.length - 1], p.kind)]); };
// Конец трубы — на новое место: соседний угол скользит по своей линии, остальная труба остается
function moveEnd(rooms, pts, to) {
  if (dist(pts[0], to) < 1) return pts;
  const next = pts[1], after = pts[2];
  if (after && (next.x === after.x || next.y === after.y)) return [to, next.y === after.y ? { x: to.x, y: next.y } : { x: next.x, y: to.y }].concat(pts.slice(2));
  return [to].concat(routePipe(rooms, to, next), pts.slice(2));
}
// next — схема с новыми комнатами и приборами; move — куда сдвинуть точки труб (или null)
function relink(s, next, move) {
  const outs = schemeOutlets(next), links = linksOf(s);
  const pipes = s.pipes.map((p, i) => {
    let pts = move ? p.pts.map(move) : p.pts;
    links[i].forEach((o, end) => {
      const to = o && outs.find(q => q.f === o.f && q.kind === o.kind);
      if (!to) return;
      const at = { x: to.x, y: to.y };
      pts = end ? moveEnd(next.rooms, pts.slice().reverse(), at).reverse() : moveEnd(next.rooms, pts, at);
    });
    // Сдвинулась только часть точек — косой участок заменяется углом
    pts = pts.slice(1).reduce((a, q) => a.concat(routePipe(next.rooms, a[a.length - 1], q)), [pts[0]]);
    return Object.assign({}, p, { pts: cleanPts(pts) });
  }).filter(p => p.pts.length > 1);
  return Object.assign({}, next, { pipes });
}
function updateFixture(s, id, patch) {
  const next = Object.assign({}, s, { fixtures: s.fixtures.map(f => (f.id === id ? Object.assign({}, f, patch) : f)) });
  return relink(s, next, null);
}
// Комната id получает контур pts; null — не помещается. move двигает точки труб и приборы этой комнаты
function reshapeRoom(s, id, pts, move) {
  const room = Object.assign({}, s.rooms.find(r => r.id === id), { pts: cleanRoom(pts) });
  const rooms = s.rooms.map(r => (r.id === id ? room : r));
  if (!roomsFit(rooms)) return null;
  const fixtures = s.fixtures.map(f => {
    if (f.room !== id) return f;
    const q = Object.assign({}, f, move ? move(f) : null);
    return Object.assign(q, seatOnWall(wallOf(room, q), q, q, false));
  });
  return relink(s, Object.assign({}, s, { rooms, fixtures }), move);
}
// Сдвиг стены (вправо и вниз — плюс). Все, что стоит у нее ближе 30 см, едет вместе с ней
function shiftWall(s, id, i, delta) {
  const room = s.rooms.find(r => r.id === id), w = wallsOf(room)[i], n = room.pts.length;
  const add = p => Object.assign({}, p, w.flat ? { y: p.y + delta } : { x: p.x + delta });
  return reshapeRoom(s, id, room.pts.map((p, j) => (j === i || j === (i + 1) % n ? add(p) : p)), p => {
    const along = w.flat ? p.x : p.y;
    return inRoom(room, p) && inward(p, w) <= 300 && along >= w.lo - 1 && along <= w.hi + 1 ? { x: add(p).x, y: add(p).y } : { x: p.x, y: p.y };
  });
}
// Новая длина стены: двигается соседняя стена справа или снизу
function resizeWall(s, id, i, len) {
  const all = wallsOf(s.rooms.find(r => r.id === id)), w = all[i], n = all.length;
  return shiftWall(s, id, w.side === 'top' || w.side === 'right' ? (i + 1) % n : (i + n - 1) % n, len - w.len);
}
// Труба, проведенная там, где теперь выступ (углы a и b), обходит его вдоль новых стен
function aroundCut(rooms, p, a, b) {
  const off = PIPE_KINDS[p.kind].off, x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  const hits = (g, m) => Math.max(g[0].x, g[1].x) > x0 - m && Math.min(g[0].x, g[1].x) < x1 + m && Math.max(g[0].y, g[1].y) > y0 - m && Math.min(g[0].y, g[1].y) < y1 + m;
  const within = q => q.x > x0 - off && q.x < x1 + off && q.y > y0 - off && q.y < y1 + off, end = p.pts[p.pts.length - 1];
  if (!segsOf(p.pts).some(g => hits(g, 0)) || within(p.pts[0]) || within(end)) return p;
  // Входит и выходит через границу «выступ плюс отступ трубы», между ними идет по этой границе: из двух сторон та, что внутри комнат
  const edge = g => nearestOnSeg({ x: clampTo(g[0].x, x0 - off, x1 + off), y: clampTo(g[0].y, y0 - off, y1 + off) }, g);
  const segs = segsOf(p.pts), i = segs.findIndex(g => hits(g, off)), j = segs.length - 1 - segs.slice().reverse().findIndex(g => hits(g, off));
  const A = edge(segs[i]), B = edge([segs[j][1], segs[j][0]]), box = rectPts(x0 - off, y0 - off, x1 - x0 + 2 * off, y1 - y0 + 2 * off);
  const at = q => box.findIndex((c, n) => dist(q, nearestOnSeg(q, [c, box[(n + 1) % 4]])) < 1), ia = at(A), ib = at(B);
  const way = back => { const out = []; for (let n = ia; n !== ib; n = (n + (back ? 3 : 1)) % 4) out.push(box[back ? n : (n + 1) % 4]); return out; };
  // На одной стороне обход вперед пуст; вырезан угол комнаты — подходит только одна сторона
  const ok = [way(false), way(true)].filter(w => w.every(q => rooms.some(r => inRoom(r, q)))).sort((c, d) => pipeLen([A].concat(c, B)) - pipeLen([A].concat(d, B)))[0];
  return ok ? Object.assign({}, p, { pts: cleanPts(p.pts.slice(0, i + 1).concat(A, ok, B, p.pts.slice(j + 1))) }) : p;
}
// Ниша (наружу) или выступ (в комнату): from — отступ от левого или верхнего конца стены
function notchWall(s, id, i, from, width, depth, inside) {
  const room = s.rooms.find(r => r.id === id), w = wallsOf(room)[i];
  if (from < 0 || width <= 0 || depth <= 0 || from + width > w.len) return null;
  const along = { x: Math.sign(w.b.x - w.a.x), y: Math.sign(w.b.y - w.a.y) }, deep = (inside ? 1 : -1) * depth;
  const start = w.side === 'top' || w.side === 'right' ? from : w.len - from - width;
  const p = (u, v) => ({ x: w.a.x + along.x * u - along.y * v, y: w.a.y + along.y * u + along.x * v });
  const next = reshapeRoom(s, id, room.pts.slice(0, i + 1).concat([p(start, 0), p(start, deep), p(start + width, deep), p(start + width, 0)], room.pts.slice(i + 1)), null);
  return next && inside ? Object.assign({}, next, { pipes: next.pipes.map(q => aroundCut(next.rooms, q, p(start, 0), p(start + width, deep))) }) : next;
}
function moveRoom(s, id, dx, dy) {
  const room = s.rooms.find(r => r.id === id), to = p => ({ x: p.x + dx, y: p.y + dy });
  return reshapeRoom(s, id, room.pts.map(to), p => (inRoom(room, p) ? to(p) : { x: p.x, y: p.y }));
}
// Новая комната встает справа от остальных через перегородку, дальше ее перетаскивают
function addRoom(s, id, name, w, h) {
  const b = s.rooms.length ? boundsOf(s.rooms) : null;
  return Object.assign({}, s, { rooms: s.rooms.concat({ id, name, pts: b ? rectPts(b.x + b.w + s.gap, b.y, w, h) : rectPts(0, 0, w, h) }) });
}
const removeRoom = (s, id) => {
  const room = s.rooms.find(r => r.id === id);
  return Object.assign({}, s, { rooms: s.rooms.filter(r => r.id !== id), fixtures: s.fixtures.filter(f => f.room !== id), pipes: s.pipes.filter(p => !p.pts.every(q => inRoom(room, q))) });
};
// Прилипание стены к соседям: через перегородку от встречной стены или вровень с такой же. at — координата стены
const FACING = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' };
function snapWallAt(s, id, w, at, tol, own) {
  const out = w.side === 'right' || w.side === 'bottom' ? -1 : 1;
  const list = s.rooms.reduce((a, r) => a.concat(r.id === id && !own ? [] : wallsOf(r).filter(q => !(r.id === id && q.i === w.i))
    .map(q => (q.side === w.side ? q.at : r.id !== id && q.side === FACING[w.side] ? q.at + out * s.gap : null))), [])
    .filter(v => v != null && Math.abs(v - at) <= tol).sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
  return list.length ? list[0] : round10(at);
}
function snapRoom(s, id, dx, dy, tol) {
  const walls = wallsOf(s.rooms.find(r => r.id === id));
  const axis = (d, flat) => walls.filter(w => w.flat === flat).map(w => { const to = snapWallAt(s, id, w, w.at + d, tol, false) - w.at; return { to, off: Math.abs(to - d) + (to === round10(w.at + d) - w.at ? tol : 0) }; }).sort((a, b) => a.off - b.off)[0].to;
  return { dx: axis(dx, false), dy: axis(dy, true) };
}
/* Сеть труб одного вида: узлы, где трубы встречаются, и прямые участки между ними. Там, где трубы лежат друг
   на друге, идет одна, самая толстая: от нее дальше отходит тройник */
const diaOf = size => +size.slice(1);
function pipeNet(s, kind) {
  const R = Math.round, segs = [], nodes = new Map(), missing = [], mm = new Map(), edges = [];
  const node = p => { const k = R(p.x) + ',' + R(p.y); if (!nodes.has(k)) nodes.set(k, { x: R(p.x), y: R(p.y), outs: [] }); return nodes.get(k); };
  const more = (d, n) => mm.set(d, (mm.get(d) || 0) + n);
  s.pipes.filter(p => p.kind === kind).forEach(p => {
    p.pts.forEach(node);
    segsOf(p.pts).forEach(([a, b]) => {
      const flat = R(a.y) === R(b.y), u = flat ? [a.x, b.x] : [a.y, b.y];
      segs.push({ g: [a, b], flat, at: R(flat ? a.y : a.x), lo: R(Math.min(u[0], u[1])), hi: R(Math.max(u[0], u[1])), d: diaOf(p.size) });
    });
  });
  schemeOutlets(s).filter(o => o.kind === kind).forEach(o => {
    const near = segs.map(q => { const p = nearestOnSeg(o, q.g); return { p, dd: dist(o, p) }; }).filter(q => q.dd < 30).sort((a, b) => a.dd - b.dd)[0];
    if (near) node(near.p).outs.push(o); else if (o.h != null) missing.push(o);
  });
  const max = list => list.reduce((a, q) => Math.max(a, q.d), 0);
  nodes.forEach(n => {
    const on = segs.filter(q => q.at === (q.flat ? n.y : n.x) && q.lo <= (q.flat ? n.x : n.y) && q.hi >= (q.flat ? n.x : n.y));
    const way = (flat, plus) => max(on.filter(q => q.flat === flat && (plus ? q.hi > (flat ? n.x : n.y) : q.lo < (flat ? n.x : n.y))));
    n.dir = { r: way(true, true), l: way(true, false), d: way(false, true), u: way(false, false) };
    n.thin = on.reduce((a, q) => Math.min(a, q.d), Infinity);
    n.pass = !n.outs.length && ((n.dir.r === n.dir.l && !n.dir.d && !n.dir.u) || (n.dir.d === n.dir.u && !n.dir.r && !n.dir.l));
  });
  const jogs = [];
  Array.from(new Set(segs.map(q => (q.flat ? 'y' : 'x') + q.at))).forEach(key => {
    const flat = key[0] === 'y', at = +key.slice(1), pos = n => (flat ? n.x : n.y), list = segs.filter(q => q.flat === flat && q.at === at);
    const stops = Array.from(nodes.values()).filter(n => !n.pass && (flat ? n.y : n.x) === at).sort((a, b) => pos(a) - pos(b));
    stops.slice(1).forEach((b, i) => {
      const a = stops[i], len = pos(b) - pos(a), d = max(list.filter(q => q.lo < pos(b) && q.hi > pos(a)));
      if (d) { more(d, len); edges.push({ d, len }); if (len < 30) jogs.push({ a, b, flat }); }
    });
  });
  // Уступ меньше 3 см — не два поворота, а неточность чертежа: узлы по его концам считаются одним
  const same = new Map(), top = n => { while (same.has(n)) n = same.get(n); return n; };
  jogs.forEach(j => {
    const a = top(j.a), b = top(j.b);
    if (a === b) return;
    const [back, on] = j.flat ? ['l', 'r'] : ['u', 'd'], big = k => Math.max(a.dir[k], b.dir[k]);
    const dir = { r: big('r'), l: big('l'), d: big('d'), u: big('u') };
    dir[back] = a.dir[back]; dir[on] = b.dir[on];
    Object.assign(a, { dir, outs: a.outs.concat(b.outs), thin: Math.min(a.thin, b.thin) });
    same.set(b, a); nodes.delete(b.x + ',' + b.y);
  });
  nodes.forEach(n => {
    const { r, l, d, u } = n.dir;
    n.legs = [r, l, d, u].filter(Boolean);
    n.straight = n.legs.length === 2 && ((r && l) || (d && u)) > 0;
    n.riser = n.outs.some(o => o.h == null);
    // Подъем к выводу идет трубой того диаметра, которым к нему подвели
    n.lifts = n.outs.filter(o => o.h != null).map(o => Math.abs(o.h - (kind === 'sewer' ? s.run.sewer : s.run.water)));
    n.lifts.forEach(len => { more(n.thin, len); edges.push({ d: n.thin, len }); });
  });
  return { nodes: Array.from(nodes.values()), edges, mm, missing };
}
// Метраж по видам и диаметрам с подъемами к выводам и неподключенные выводы
function schemeTotals(s) {
  const nets = Object.keys(PIPE_KINDS).map(kind => ({ kind, net: pipeNet(s, kind) }));
  return {
    rows: nets.reduce((a, q) => a.concat(Array.from(q.net.mm.keys()).sort((x, y) => x - y).map(d => ({ kind: q.kind, size: 'Ø' + d, mm: Math.round(q.net.mm.get(d)) }))), []),
    missing: nets.reduce((a, q) => a.concat(q.net.missing), []),
  };
}
// Метры для покупки: с запасом, вверх до 0,1 м
const metersWithReserve = mm => Math.ceil(mm * (100 + SCHEME_RESERVE) / 10000 - 1e-9) / 10;

/* Детали по схеме: трубы и фитинги из каталога */
const mpDia = d => (d === 25 ? 26 : d);
const WATER_MATS = {
  ppr: { name: 'Полипропилен', dias: [20, 25, 32],
    pipe: (kind, d) => [kind === 'hot' ? 'pprfb' : 'ppr', 'Ø' + d], elbow45: d => ['ppr-45', 'Ø' + d], elbow: d => ['ppr-90', 'Ø' + d], red: (a, b) => ['ppr-red', a + '×' + b],
    tee: (a, b) => (a === b ? ['ppr-tee', 'Ø' + a] : ['ppr-teer', a + '×' + b + '×' + a]) },
  mp: { name: 'Металлопластик', dias: [16, 20, 25],
    pipe: (kind, d) => ['mp', { 16: '16×2,0', 20: '20×2,0', 25: '26×3,0' }[d]], elbow: d => ['mp-90', 'Ø' + mpDia(d)], red: (a, b) => ['mp-cpl', mpDia(a) + '×' + mpDia(b)],
    tee: (a, b) => ['mp-tee', [a, b, a].map(mpDia).join('×')] },
};
const SEWER_LENS = [2000, 1000, 500, 250];
const PPR_BAR = 4000; // длина палки: на участке длиннее нужна муфта
// Возвращает parts — позиции каталога { pid, size, qty }; extra — чего в каталоге нет; bad — диаметры, которых нет у материала
function schemeParts(s) {
  const mat = WATER_MATS[s.mat] || WATER_MATS.ppr, got = new Map(), extra = new Map(), bad = [], meters = new Map();
  const put = ([pid, size], qty) => {
    const part = PART_BY_ID[pid], to = part.sizes.includes(size) ? got : extra, key = keyOf(pid, size), old = to.get(key);
    if (old) old.qty += qty; else to.set(key, { pid, size, qty, name: part.name, unit: part.unit });
  };
  // Детали, которой в каталоге нет совсем
  const other = (name, size, qty) => { const key = name + '|' + size, old = extra.get(key); if (old) old.qty += qty; else extra.set(key, { pid: key, size, qty, name, unit: 'шт' }); };
  ['cold', 'hot', 'sewer'].forEach(kind => {
    const net = pipeNet(s, kind), sewer = kind === 'sewer', fits = d => sewer || mat.dias.includes(d);
    net.mm.forEach((mm, d) => { if (!fits(d)) bad.push({ kind, size: 'Ø' + d }); });
    // Переход с диаметра a на b; с Ø110 на Ø32 — через Ø50
    const red = (a, b) => { if (a === b) return; if (!sewer) put(mat.red(a, b), 1); else if (a === 110 && b === 32) { red(110, 50); red(50, 32); } else put(['s-red', a + '×' + b], 1); };
    // Тройник с отводом b на трубе a; в канализации лежачий — косой, с отводом 45°, к подъему — прямой
    const tee = (a, b, up) => {
      if (!sewer) { put(mat.tee(a, b), 1); return; }
      const c = a === 110 && b === 32 ? 50 : b;
      put([up ? 's-t87' : 's-t45', a + '×' + c], 1); red(c, b);
      if (!up) put(['s-45', 'Ø' + b], 1);
    };
    const turn = (d, up) => { if (!sewer) put(mat.elbow(d), 1); else if (up) put(['s-87', 'Ø' + d], 1); else put(['s-45', 'Ø' + d], 2); };
    net.nodes.filter(n => n.legs.concat(n.thin).every(fits)).forEach(n => {
      const legs = n.legs.slice().sort((a, b) => b - a), big = legs[0];
      // Стояк — еще один подход к узлу, той же трубой, что и самая толстая
      if (n.riser) legs.unshift(big);
      if (legs.length === 2 && !n.riser) { if (!n.straight) turn(legs[1], false); red(big, legs[1]); }
      if (legs.length > 2) { legs.slice(2).forEach(b => tee(big, b, false)); red(big, legs[1]); }
      n.lifts.forEach((len, i) => {
        if (n.legs.length + i > 1) tee(big, n.thin, true); else if (len > 30) turn(n.thin, true);
        if (sewer) return;
        if (s.mat === 'mp') put(['mp-wall', mpDia(n.thin) + '×½"'], 1); else { red(n.thin, 20); put(['ppr-wall', '20×½" ВР'], 1); }
      });
    });
    // Канализация — кусками: длина участка вверх до 250 мм, сначала самые длинные трубы; до 6 см закрывают раструбы фитингов
    if (sewer) net.edges.forEach(e => {
      let rest = Math.ceil((e.len - 60) / 250) * 250;
      SEWER_LENS.filter(l => PART_BY_ID['s-pipe'].sizes.includes('Ø' + e.d + '×' + l)).forEach(l => { const n = Math.floor(rest / l); if (n > 0) { put(['s-pipe', 'Ø' + e.d + '×' + l], n); rest -= n * l; } });
    });
    else {
      net.mm.forEach((mm, d) => { if (fits(d)) { const key = mat.pipe(kind, d).join('|'); meters.set(key, (meters.get(key) || 0) + mm); } });
      if (s.mat !== 'mp') net.edges.filter(e => fits(e.d)).forEach(e => { const n = Math.ceil(e.len / PPR_BAR) - 1; if (n > 0) put(['ppr-cpl', 'Ø' + e.d], n); });
    }
  });
  // Обходы препятствий мастер отмечает на трубе сам (by): труба смещается двумя углами 45°
  s.pipes.filter(p => p.by > 0).forEach(p => {
    const d = diaOf(p.size), n = 2 * p.by;
    if (p.kind === 'sewer') put(['s-45', p.size], n);
    else if (mat.dias.includes(d)) mat.elbow45 ? put(mat.elbow45(d), n) : other('Пресс-угол 45°', 'Ø' + mpDia(d), n);
  });
  meters.forEach((mm, key) => put(key.split('|'), metersWithReserve(mm)));
  const order = new Map(PARTS.map((q, i) => [q.id, i]));
  const place = q => (order.has(q.pid) ? order.get(q.pid) : PARTS.length), sizeAt = q => (PART_BY_ID[q.pid] ? PART_BY_ID[q.pid].sizes.indexOf(q.size) : 0);
  const sorted = map => Array.from(map.values()).sort((a, b) => place(a) - place(b) || sizeAt(a) - sizeAt(b));
  return { parts: sorted(got), extra: sorted(extra), bad };
}
// Перенос в список. sch — сколько в позиции «от схемы»: при повторном переносе меняется только эта часть,
// добавленное руками остается, лишнее от прошлой схемы убирается
function applySchemeParts(items, parts, now) {
  const want = new Map(parts.map(p => [keyOf(p.pid, p.size), p])), out = [];
  items.forEach(i => {
    const p = want.get(i.key), n = p ? p.qty : 0;
    want.delete(i.key);
    if (!p && !i.sch) { out.push(i); return; }
    const qty = parseQty(Math.max(0, i.qty + n - (i.sch || 0)), i.unit);
    if (!(qty > 0)) return;
    const next = Object.assign({}, i, { qty });
    if (p) next.sch = n; else delete next.sch;
    out.push(next);
  });
  want.forEach((p, key) => { const part = PART_BY_ID[p.pid]; out.push({ key, pid: p.pid, name: part.name, size: p.size, unit: part.unit, group: part.group, qty: p.qty, note: '', at: now, sch: p.qty }); });
  return out;
}

/* ---------- Текст для мессенджера ---------- */
function buildText(job, date) {
  const lines = ['Объект: ' + job.name];
  if (job.address) lines.push('Адрес: ' + job.address);
  lines.push('Дата: ' + date, '');
  sortedGroups(job.items).forEach(g => {
    lines.push(g.name.toUpperCase());
    g.items.forEach(i => lines.push('• ' + fullName(i) + ' — ' + qtyUnit(i.qty, i.unit) + (i.note ? ' (' + i.note + ')' : '')));
    lines.push('');
  });
  lines.push('Всего позиций: ' + job.items.length);
  return lines.join('\n');
}

return {
  CATALOG, OWN, GROUP_ORDER, GROUP_NAME, PARTS, PART_BY_ID, UNITS, INT_UNITS, PRESETS, MAX_QTY, SIZE_RENAMES,
  keyOf, fmtQty, parseQty, plural, unitFor, qtyUnit, unitPer, fullName, findItem, groupOf, sortedGroups,
  initialSize, formFor, switchSize, qtyForm, rowState,
  applyItem, restoreItem, stepQty, bumpJob, exampleJob,
  WORK_UNITS, DEFAULT_WORKS, MAX_PRICE, CURRENCY, parsePrice, fmtMoney, priceInput, workEntry, lineSum, worksTotal, workLine,
  filterWorks, mergeWorkLists, buildClientText, buildPriceListText,
  PIN_LEN, PIN_LOCK_AFTER, PIN_MAX_TRIES, PIN_PAUSE, isPin, pinLockedOnStart, pinLockedOnReturn, pinFail, pinWait,
  hashPin, makePinRecord, checkPin,
  BIRTHDAY, isBirthday,
  PIPE_KINDS, FIXTURES, SCHEME_RESERVE, ROOM_NAMES, emptyScheme, migrateScheme,
  wallsOf, wallOf, wallDist, inRoom, roomOk, roomsFit, boundsOf, isRect, addRoom, removeRoom, moveRoom, snapRoom, shiftWall, snapWallAt, resizeWall, notchWall,
  placeFixture, freePlace, seatOnWall, fixtureClash, fixtureBox, fixtureW, fixtureD, fixturePoint, fixtureOutlets, schemeOutlets, updateFixture,
  segsOf, segLen, pipeLen, nearestOnSeg, snapPoint, routePipe, cleanPts, schemeTotals, metersWithReserve,
  WATER_MATS, schemeParts, applySchemeParts,
  normalizeItems, normalizeJob, backupJobs, mergeJobs, buildText,
};
});
