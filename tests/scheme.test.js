// Тесты схемы разводки: комнаты и их форма, место прибора, прилипание, путь трубы, перенос, метраж.
// Запуск из папки pwa: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core.js');

const xy = pts => pts.map(p => [p.x, p.y]);
const pipe = (kind, size, ...pts) => ({ id: kind + pts.length, kind, size, pts: pts.map(([x, y]) => ({ x, y })) });
const out = (s, id, kind) => C.schemeOutlets(s).find(o => o.f === id && o.kind === kind);
const straight = s => s.pipes.forEach(p => C.segsOf(p.pts).forEach(([a, b]) => assert.ok(a.x === b.x || a.y === b.y, 'только прямые углы')));
// Ванная 2,4 × 1,8 м: стояк в левом верхнем углу, раковина у верхней стены
const base = () => Object.assign(C.addRoom(C.emptyScheme(), 'v', 'Ванная', 2400, 1800), { fixtures: [
  { id: 'r', type: 'riser', room: 'v', side: 'top', x: 150, y: 0 },
  { id: 's', type: 'sink', room: 'v', side: 'top', x: 1200, y: 0 },
] });
const roomPts = (s, id) => xy(s.rooms.find(r => r.id === id).pts);

test('схема: прибор встает к ближайшей стене и не выходит за углы', () => {
  const s0 = Object.assign(base(), { fixtures: [] }), at = (t, x, y) => { const f = C.placeFixture(s0, { type: t }, { x, y }); return [f.side, f.x, f.y]; };
  assert.deepEqual(at('sink', 1203, 200), ['top', 1200, 0]);
  assert.deepEqual(at('sink', 100, 900), ['left', 0, 900]);
  assert.deepEqual(at('sink', 2390, 1200), ['right', 2400, 1200]);
  assert.deepEqual(at('sink', 20, 5), ['top', 300, 0]);
  assert.deepEqual(at('bath', 1500, 1790), ['bottom', 1550, 1800], 'почти в углу — встает в угол');
});

test('прибор: встает только туда, где помещается целиком', () => {
  // «Кв. 45» со снимка: ванну тянут к стене выступа 70 см, раковина рядом
  const s = Object.assign(C.notchWall(C.addRoom(C.emptyScheme(), 'v', 'Ванная', 2400, 2000), 'v', 1, 0, 700, 800, true), { fixtures: [{ id: 's', type: 'sink', room: 'v', side: 'top', x: 1300, y: 0 }] });
  const bath = { id: 'b', type: 'bath', w: 1700 }, on = C.placeFixture(s, bath, { x: 1600, y: 350 });
  assert.ok(on.clash, 'у короткой стены места нет');
  assert.deepEqual(C.fixtureClash(s, Object.assign({}, bath, { room: 'v', side: 'right', x: 1600, y: 350 })), { wall: true });
  assert.equal(C.placeFixture(s, bath, { x: 1500, y: 1900 }).clash, undefined);
  // Г-образная: прибор помещается у стены, но заходит на вырез
  assert.deepEqual(C.fixtureClash(s, { id: 'x', type: 'shower', room: 'v', side: 'right', x: 2400, y: 1000 }), { wall: true });
});

test('прибор: место занято — встает вплотную, далеко от свободного — отказ; бойлер и стояк не мешают', () => {
  const s = base(), at = (type, x, y) => C.placeFixture(s, { type }, { x, y });
  assert.equal(at('toilet', 1450, 100).x, 1700, 'раковина занимает 900…1500');
  assert.equal(at('toilet', 1200, 100).clash.other.id, 's');
  assert.equal(at('boiler', 1200, 100).x, 1200);
  assert.equal(at('washer', 1200, 100).x, 1200, 'стиралка под раковиной');
  assert.equal(at('toilet', 200, 100).x, 200, 'унитаз перед стояком');
});

test('прибор: новая ванна берет размер по стене, слив остается у края, размер можно поправить', () => {
  let s = C.addRoom(C.emptyScheme(), 'v', 'Ванная', 1500, 2400);
  const b = C.placeFixture(s, { type: 'bath' }, { x: 700, y: 2350 });
  assert.deepEqual([b.w, b.side, b.x, b.clash], [1500, 'bottom', 750, undefined]);
  assert.equal(C.placeFixture(s, { type: 'bath' }, { x: 1450, y: 1200 }).w, 1700, 'у длинной стены — обычная');
  s = Object.assign({}, s, { fixtures: [Object.assign({ id: 'b', type: 'bath' }, b)] });
  assert.equal(out(s, 'b', 'sewer').x, 1500 - 250);
  s.pipes = [pipe('sewer', 'Ø50', [210, 210], [210, 2190], [1250, 2190])];
  s = C.updateFixture(s, 'b', { w: 1200 });
  assert.equal(out(s, 'b', 'sewer').x, 750 + 600 - 250);
  assert.ok(!C.schemeTotals(s).missing.some(o => o.kind === 'sewer'), 'труба едет за сливом');
  // Комнату сузили: ванна больше не помещается и это видно
  assert.deepEqual(C.fixtureClash(C.resizeWall(C.updateFixture(s, 'b', { w: 1500 }), 'v', 0, 1400), Object.assign({}, s.fixtures[0], { w: 1500, x: 700 })), { wall: true });
});

test('прибор: тянут мимо занятого места — не прыгает через комнату и не дергается между стенами', () => {
  // Запись с S22: стиралка у левой стены, палец ведут к ванне и вдоль нее
  const s = kv45(), w = { id: 'w', type: 'washer', room: 'v', side: 'left', x: 0, y: 1000 };
  s.fixtures.push(w);
  let now = w;
  for (let x = 300; x <= 900; x += 25) for (const y of [1000, 1200, 1300, 1380, 1250, 1100]) {
    const at = C.placeFixture(s, w, { x, y }, now);
    if (at.clash) continue;
    assert.ok(at.side === 'left' && at.room === 'v', x + ',' + y + ' → ' + at.side + ' ' + at.x + ',' + at.y);
    now = Object.assign({}, w, at);
  }
  assert.equal(C.placeFixture(s, w, { x: 1500, y: 1650 }, now).clash.other.id, 'b', 'на середине ванны — занято');
  assert.equal(C.placeFixture(s, w, { x: 500, y: 2400 }, now).room, 't', 'в соседнюю комнату — можно');
  // Касание в пустое место: ближайшая стена, а не дальний угол
  const at = C.placeFixture(s, w, { x: 700, y: 1000 });
  assert.deepEqual([at.room, at.side], ['v', 'left']);
});

test('прибор: у угла встает к той стене, куда его привели, а не липнет к прежней', () => {
  const s = Object.assign(kv45(), { pipes: [] }), sink = s.fixtures[1];
  assert.deepEqual(C.placeFixture(s, sink, { x: 1300, y: 225 }, Object.assign({}, sink, { side: 'right', x: 1600, y: 300 })).side, 'top');
  const wc = s.fixtures[3];
  assert.deepEqual(C.placeFixture(s, wc, { x: 450, y: 3175 }, Object.assign({}, wc, { side: 'right', x: 900, y: 3160 })).side, 'bottom');
});

test('прибор: новый сразу встает на свободное видимое место, не на трубы и не на другие приборы', () => {
  const s = kv45(), all = { x0: -10, y0: -10, x1: 2410, y1: 3510 };
  const put = (type, view) => { const at = C.freePlace(s, type, view || all); return at && Object.assign({ type }, at); };
  Object.keys(C.FIXTURES).forEach(type => {
    const f = put(type);
    assert.equal(C.fixtureClash(s, f), null, type);
  });
  const b = C.fixtureBox(put('washer'));
  assert.ok(!s.pipes.some(p => p.pts.some(q => q.x > b.x0 && q.x < b.x1 && q.y > b.y0 && q.y < b.y1)));
  // Приближен туалет: унитаз встает в нем, хотя в ванной места больше
  assert.equal(put('sink', { x0: -10, y0: 2050, x1: 1000, y1: 3510 }).room, 't');
  assert.equal(put('shower', { x0: 0, y0: 0, x1: 500, y1: 500 }), null, 'в видимой части тесно');
  const empty = C.addRoom(C.emptyScheme(), 'v', '', 1500, 2400), view = { x0: 0, y0: 0, x1: 1500, y1: 2400 };
  assert.equal(C.freePlace(empty, 'bath', view).w, 1700);
  const r = C.freePlace(empty, 'riser', view);
  assert.ok([150, 1350].includes(r.x) || [150, 2250].includes(r.y), 'стояк в углу');
});

test('схема: горячая слева, холодная справа, если стоять лицом к прибору, у любой стены', () => {
  const at = side => { const o = C.fixtureOutlets({ id: 'x', type: 'sink', side, x: 900, y: 900 }); return { h: o.find(q => q.kind === 'hot'), c: o.find(q => q.kind === 'cold') }; };
  assert.ok(at('top').h.x < at('top').c.x);
  assert.ok(at('bottom').h.x > at('bottom').c.x);
  assert.ok(at('left').h.y > at('left').c.y);
  assert.ok(at('right').h.y < at('right').c.y);
});

test('схема: точка прилипает к выводу, к трубе, к стене, а горячая не цепляет холодную', () => {
  const s = base(), o = out(s, 's', 'cold');
  assert.deepEqual(C.snapPoint(s, 'cold', { x: o.x + 60, y: o.y + 70 }, null, 150), { x: o.x, y: o.y, on: 'outlet' });
  s.pipes = [pipe('cold', 'Ø20', [150, 50], [2350, 50])];
  assert.deepEqual(C.snapPoint(s, 'cold', { x: 1900, y: 120 }, null, 150), { x: 1900, y: 50, on: 'pipe' });
  assert.equal(C.snapPoint(s, 'hot', { x: 1900, y: 120 }, null, 150).on, 'free');
  assert.deepEqual(C.snapPoint(s, 'cold', { x: 2300, y: 900 }, null, 150), { x: 2350, y: 900, on: 'free' });
  assert.equal(C.snapPoint(s, 'cold', { x: 1000, y: 960 }, { x: 400, y: 900 }, 150).y, 900, 'выравнивается по прошлой точке');
});

test('схема: угол трубы выбирается ближе к стенам, лишние точки убираются', () => {
  const rooms = base().rooms;
  assert.deepEqual(xy(C.routePipe(rooms, { x: 150, y: 50 }, { x: 2350, y: 900 })), [[2350, 50], [2350, 900]]);
  assert.deepEqual(xy(C.routePipe(rooms, { x: 150, y: 50 }, { x: 900, y: 50 })), [[900, 50]]);
  assert.deepEqual(xy(C.cleanPts([{ x: 0, y: 50 }, { x: 500, y: 50 }, { x: 500, y: 50 }, { x: 900, y: 50 }, { x: 900, y: 300 }])), [[0, 50], [900, 50], [900, 300]]);
});

test('схема: метраж = план + подъем к выводу, запас 10% вверх до 0,1 м', () => {
  const s = base();
  s.pipes = [pipe('cold', 'Ø20', [150, 50], [1275, 50])];
  const t = C.schemeTotals(s);
  assert.deepEqual(t.rows, [{ kind: 'cold', size: 'Ø20', mm: 1125 + 450 }]);
  assert.deepEqual(t.missing.map(o => o.kind).sort(), ['hot', 'sewer'], 'стояк в неподключенных не числится');
  assert.equal(C.metersWithReserve(1575), 1.8);
  assert.equal(C.metersWithReserve(4000), 4.4, 'ровное число не округляется лишний раз');
  s.fixtures[1].h = { cold: 700 };
  assert.equal(C.schemeTotals(s).rows[0].mm, 1125 + 600, 'своя высота вывода');
});

test('схема: вывод на проходящей трубе подключен, общий участок не считается дважды', () => {
  const s = base();
  s.pipes = [pipe('cold', 'Ø20', [150, 50], [2350, 50], [2350, 900]), pipe('cold', 'Ø20', [150, 50], [1275, 50])];
  const t = C.schemeTotals(s);
  assert.equal(t.rows[0].mm, 2200 + 850 + 450);
  assert.ok(!t.missing.some(o => o.kind === 'cold'));
  s.pipes[1].size = 'Ø16';
  assert.deepEqual(C.schemeTotals(s).rows.map(r => r.size).sort(), ['Ø16', 'Ø20'], 'другой диаметр — отдельная труба');
});

test('схема: прибор передвинули — конец трубы едет следом и остается прямым', () => {
  let s = base();
  s.pipes = [pipe('cold', 'Ø20', [150, 50], [1275, 50])];
  s = C.updateFixture(s, 's', { x: 1600 });
  assert.deepEqual(xy(s.pipes[0].pts), [[150, 50], [1675, 50]]);
  s = C.updateFixture(s, 's', { side: 'right', x: 2400, y: 900 });
  const pts = s.pipes[0].pts, o = out(s, 's', 'cold');
  assert.deepEqual(xy(pts.slice(-1)), [[o.x, o.y]]);
  straight(s);
  assert.ok(!C.schemeTotals(s).missing.some(q => q.kind === 'cold'));
});

test('комната: выступ в углу дает Г-образную, ниша и выступ в середине стены, обратный сдвиг убирает нишу', () => {
  const s = base();
  // Правая стена (1): выступ от верхнего угла, 80 см в ширину и 60 в глубину
  const g = C.notchWall(s, 'v', 1, 0, 800, 600, true);
  assert.deepEqual(roomPts(g, 'v'), [[0, 0], [1800, 0], [1800, 800], [2400, 800], [2400, 1800], [0, 1800]]);
  assert.ok(!C.inRoom(g.rooms[0], { x: 2100, y: 400 }) && C.inRoom(g.rooms[0], { x: 2100, y: 1200 }));
  const niche = C.notchWall(s, 'v', 2, 500, 400, 300, false); // нижняя стена, отступ от левого угла
  assert.equal(niche.rooms[0].pts.length, 8);
  assert.ok(C.inRoom(niche.rooms[0], { x: 700, y: 2000 }) && !C.inRoom(niche.rooms[0], { x: 300, y: 2000 }));
  const back = C.wallsOf(niche.rooms[0]).find(w => w.at === 2100);
  assert.deepEqual(roomPts(C.shiftWall(niche, 'v', back.i, -300), 'v').length, 4);
});

test('комната: то, что не помещается, отклоняется', () => {
  const s = base();
  assert.equal(C.notchWall(s, 'v', 0, 500, 400, 1800, true), null, 'выступ насквозь');
  assert.equal(C.notchWall(s, 'v', 0, 2200, 400, 100, true), null, 'шире стены');
  assert.equal(C.shiftWall(s, 'v', 1, -2400), null, 'стена на стене');
  const two = C.addRoom(s, 't', 'Туалет', 900, 1200);
  assert.equal(C.shiftWall(two, 'v', 1, 300), null, 'мешает соседняя комната');
  assert.equal(C.moveRoom(two, 't', -500, 0), null, 'наложение комнат');
});

test('комната: стена сдвинулась — приборы и трубы у нее едут вместе', () => {
  let s = base();
  s.fixtures.push({ id: 'w', type: 'washer', room: 'v', side: 'right', x: 2400, y: 1000 });
  const w = out(s, 'w', 'cold');
  s.pipes = [pipe('cold', 'Ø20', [150, 50], [2350, 50], [w.x, w.y])];
  s = C.resizeWall(s, 'v', 0, 3000);
  assert.deepEqual(roomPts(s, 'v'), [[0, 0], [3000, 0], [3000, 1800], [0, 1800]]);
  assert.equal(s.fixtures[2].x, 3000);
  assert.deepEqual(xy(s.pipes[0].pts), [[150, 50], [2950, 50], [2950, w.y]]);
  s = C.resizeWall(s, 'v', 2, 2600);
  assert.deepEqual(roomPts(s, 'v')[1], [2600, 0], 'нижняя стена тоже растет вправо');
  assert.ok(!C.schemeTotals(s).missing.some(o => o.f === 'w' && o.kind === 'cold'));
});

test('комната: проведенная труба обходит новый выступ в углу и посреди стены', () => {
  const s = base();
  s.pipes = [pipe('cold', 'Ø20', [150, 50], [2350, 50], [2350, 900])];
  assert.deepEqual(xy(C.notchWall(s, 'v', 1, 0, 600, 400, true).pipes[0].pts), [[150, 50], [1950, 50], [1950, 650], [2350, 650], [2350, 900]]);
  s.fixtures = [];
  assert.deepEqual(xy(C.notchWall(s, 'v', 0, 500, 400, 300, true).pipes[0].pts), [[150, 50], [450, 50], [450, 350], [950, 350], [950, 50], [2350, 50], [2350, 900]]);
  assert.deepEqual(xy(C.notchWall(s, 'v', 0, 500, 400, 300, false).pipes[0].pts), xy(s.pipes[0].pts), 'ниша труб не трогает');
});

test('несколько комнат: новая встает через перегородку, прилипает к соседней, труба идет сквозь стену', () => {
  let s = C.addRoom(base(), 't', 'Туалет', 900, 1200);
  assert.deepEqual(roomPts(s, 't')[0], [2500, 0]);
  // Тянем под ванную с промахом 4 см по каждой оси
  const d = C.snapRoom(s, 't', -2460, 1940, 100);
  assert.deepEqual(d, { dx: -2500, dy: 1900 });
  s = C.moveRoom(s, 't', d.dx, d.dy);
  assert.deepEqual(roomPts(s, 't')[0], [0, 1900]);
  s.fixtures.push(Object.assign({ id: 'u', type: 'toilet' }, C.placeFixture(s, { type: 'toilet' }, { x: 60, y: 2500 })));
  assert.equal(s.fixtures[2].room, 't');
  const o = out(s, 'u', 'cold');
  s.pipes = [pipe('cold', 'Ø20', [150, 50], [50, 50], [o.x, o.y])];
  assert.equal(C.schemeTotals(s).rows[0].mm, 100 + (o.y - 50) + 100, 'перегородка входит в длину');
  const far = C.moveRoom(s, 't', 300, 0);
  straight(far);
  assert.deepEqual(xy(far.pipes[0].pts.slice(-1)), [[o.x + 300, o.y]]);
  const less = C.removeRoom(s, 't');
  assert.deepEqual([less.rooms.length, less.fixtures.length], [1, 2]);
});

test('Г-образная комната: труба не режет вырезанный угол', () => {
  const s = C.notchWall(base(), 'v', 1, 0, 800, 600, true);
  // От верхней стены к правой: прямой угол через вырез нельзя
  assert.deepEqual(xy(C.routePipe(s.rooms, { x: 1700, y: 700 }, { x: 2350, y: 1500 }))[0], [1700, 1500]);
});

// «Кв. 45» из обучающего видео: Г-образная ванная и туалет под ней
const kv45 = () => {
  let s = C.moveRoom(C.addRoom(C.notchWall(C.addRoom(C.emptyScheme(), 'v', 'Ванная', 2400, 2000), 'v', 1, 0, 700, 800, true), 't', 'Туалет', 900, 1400), 't', -2500, 2100);
  const fx = (id, type, side, x, y, room) => ({ id, type, room: room || 'v', side, x, y });
  return Object.assign(s, { fixtures: [fx('r', 'riser', 'top', 150, 0), fx('s', 'sink', 'top', 1300, 0), fx('b', 'bath', 'bottom', 1550, 2000), fx('u', 'toilet', 'bottom', 450, 3500, 't')], pipes: [
    pipe('cold', 'Ø20', [50, 50], [1375, 50]), pipe('cold', 'Ø20', [50, 50], [50, 1950], [2075, 1950]), pipe('cold', 'Ø20', [50, 50], [50, 3450], [300, 3450]),
    pipe('hot', 'Ø20', [130, 130], [1225, 130]), pipe('hot', 'Ø20', [130, 130], [130, 1870], [2225, 1870]),
    pipe('sewer', 'Ø50', [210, 210], [1300, 210]), pipe('sewer', 'Ø50', [210, 210], [210, 1790], [2150, 1790]), pipe('sewer', 'Ø110', [210, 210], [210, 3290], [450, 3290])] });
};
const list = r => Object.fromEntries(r.parts.map(p => [p.pid + ' ' + p.size, p.qty]));

test('детали по схеме: сошлось с ручным счетом', () => {
  const r = C.schemeParts(kv45());
  assert.deepEqual([r.extra, r.bad], [[], []]);
  assert.deepEqual(list(r), {
    // холодная 1325+2025+3400+250 и подъемы 450+650+100; горячая 1095+1740+2095 и 450+650
    'ppr Ø20': 9.1, 'pprfb Ø20': 6.7,
    // углы: 3 подъема и поворот к унитазу, 2 подъема и поворот к ванне; тройники: у стояка (хол., гор.) и к ванне
    'ppr-90 Ø20': 7, 'ppr-tee Ø20': 3, 'ppr-wall 20×½" ВР': 5,
    // Ø50: 1090, подъем 450, 1940. Ø110: 1580, 1500, 240, подъем 130
    's-pipe Ø50×250': 1, 's-pipe Ø50×500': 1, 's-pipe Ø50×1000': 1, 's-pipe Ø50×2000': 1,
    's-pipe Ø110×250': 3, 's-pipe Ø110×500': 2, 's-pipe Ø110×1000': 2,
    's-45 Ø50': 2, 's-45 Ø110': 2, 's-87 Ø50': 1, 's-87 Ø110': 1, 's-t45 110×50': 2,
  });
});

test('детали: уступ в несколько миллиметров — не лишний поворот', () => {
  const s = base();
  s.fixtures[1] = { id: 's', type: 'bath', room: 'v', side: 'bottom', x: 850, y: 1800 }; // горячая: x = 1525
  s.pipes = [pipe('hot', 'Ø20', [130, 130], [1530, 130], [1530, 1670], [1525, 1670])];
  const l = list(C.schemeParts(s));
  assert.deepEqual([l['ppr-90 Ø20'], l['ppr-wall 20×½" ВР'], l['ppr-tee Ø20']], [2, 1, undefined], 'поворот и подъем к ванне');
});

test('детали: металлопластик, переходы и то, чего нет в каталоге', () => {
  const s = kv45();
  s.mat = 'mp';
  const mp = list(C.schemeParts(s));
  assert.deepEqual([mp['mp 20×2,0'], mp['mp-90 Ø20'], mp['mp-tee 20×20×20'], mp['mp-wall 20×½"']], [15.7, 7, 3, 5]);
  // Магистраль Ø25 с отводом Ø20 на раковину по дороге
  const t = base();
  t.pipes = [pipe('cold', 'Ø25', [50, 50], [2350, 50]), pipe('cold', 'Ø20', [2350, 50], [2350, 900])];
  let r = list(C.schemeParts(t));
  assert.deepEqual([r['ppr-90 Ø20'], r['ppr-red 25×20'], r['ppr-tee Ø25']], [1, 2, 1], 'переход на повороте и у водорозетки');
  t.pipes[1].size = 'Ø16';
  assert.deepEqual(C.schemeParts(t).bad, [{ kind: 'cold', size: 'Ø16' }]);
  t.mat = 'mp';
  assert.deepEqual(C.schemeParts(t).extra.map(p => p.name + ' ' + p.size), ['Пресс-муфта 26×16', 'Пресс-тройник 26×26×26', 'Пресс-водорозетка 26×½"']);
});

test('детали: за каждый обход препятствия — два угла 45° диаметра этой трубы', () => {
  const s = kv45(), was = list(C.schemeParts(s));
  s.pipes[1].by = 2; s.pipes[5].by = 1;
  const l = list(C.schemeParts(s));
  assert.equal(l['ppr-45 Ø20'], 4);
  assert.equal(l['s-45 Ø50'], was['s-45 Ø50'] + 2, 'к отводам канализации прибавилось');
  delete l['ppr-45 Ø20']; l['s-45 Ø50'] -= 2;
  assert.deepEqual(l, was, 'остальное не изменилось');
  assert.equal(C.updateFixture(s, 'b', { x: 1500 }).pipes[1].by, 2, 'прибор двигают — обходы остаются');
  s.mat = 'mp';
  const r = C.schemeParts(s);
  assert.deepEqual(r.extra.map(p => [p.name, p.size, p.qty]), [['Пресс-угол 45°', 'Ø20', 4]], 'в каталоге нет — подобрать самому');
  assert.equal(list(r)['mp-90 Ø20'], 7);
  s.mat = 'ppr'; s.pipes[1].size = 'Ø16';
  assert.equal(list(C.schemeParts(s))['ppr-45 Ø20'], undefined, 'диаметра нет у материала — не считаем');
});

test('детали: повторный перенос меняет только свое количество', () => {
  const hand = [{ key: 'ppr-90|Ø20', pid: 'ppr-90', size: 'Ø20', name: 'Угол PPR 90°', unit: 'шт', group: 'ppr', qty: 3, note: 'запас', at: 1 }, { key: 'c-fum|19 мм × 15 м', pid: 'c-fum', size: '19 мм × 15 м', unit: 'шт', qty: 2, at: 1 }];
  const angle = l => l.find(i => i.key === 'ppr-90|Ø20'), parts = C.schemeParts(kv45()).parts;
  let l = C.applySchemeParts(hand, parts, 5);
  assert.deepEqual([angle(l).qty, angle(l).note, l.find(i => i.pid === 'c-fum').qty], [10, 'запас', 2]);
  assert.deepEqual(C.applySchemeParts(l, parts, 6), l, 'схема не менялась — список тоже');
  l = l.map(i => (i === angle(l) ? Object.assign({}, i, { qty: 12 }) : i));
  const s = kv45();
  s.pipes = s.pipes.filter(p => p.kind !== 'hot');
  l = C.applySchemeParts(l, C.schemeParts(s).parts, 7);
  assert.equal(angle(l).qty, 9, 'минус три угла горячей, пять ручных на месте');
  assert.ok(!l.some(i => i.pid === 'pprfb'), 'горячей больше нет');
  const none = C.applySchemeParts(l, [], 8);
  assert.deepEqual(none.map(i => [i.pid, i.qty, i.sch]), [['ppr-90', 5, undefined], ['c-fum', 2, undefined]]);
  assert.deepEqual(C.normalizeItems(l).map(i => i.sch), l.map(i => i.sch), 'пометка переживает перезапуск и копию');
});

test('схема первой пробы переводится в новый вид без потерь', () => {
  const old = { v: 1, room: { w: 1700, h: 2400 }, run: { water: 100, sewer: 50 }, fixtures: [{ id: 'b', type: 'bath', side: 'bottom', pos: 850 }, { id: 'l', type: 'toilet', side: 'left', pos: 970 }], pipes: [pipe('cold', 'Ø20', [150, 50], [50, 50], [50, 820])] };
  const s = C.migrateScheme(old);
  assert.deepEqual([s.v, s.rooms.length, s.fixtures[0].x, s.fixtures[0].y], [2, 1, 850, 2400]);
  assert.deepEqual([out(s, 'l', 'cold').x, out(s, 'l', 'cold').y], [50, 820], 'труба осталась на выводе');
  assert.equal(C.migrateScheme(s), s);
  assert.equal(C.migrateScheme(undefined), null);
});

test('схема: хранится в объекте и переживает резервную копию', () => {
  const job = { id: 'j', name: 'Кв. 1', items: [], works: [], updatedAt: 5, scheme: base() };
  const copy = C.backupJobs(JSON.parse(JSON.stringify({ jobs: [job] })));
  assert.deepEqual(C.mergeJobs([], copy).jobs[0].scheme, job.scheme);
});
