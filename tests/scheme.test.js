// Тесты схемы разводки: место прибора, прилипание, путь трубы, перенос прибора, метраж.
// Запуск из папки pwa: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core.js');

// Ванная 2,4 × 1,8 м: стояк в левом верхнем углу, раковина у верхней стены
const room = { w: 2400, h: 1800 };
const base = () => Object.assign(C.emptyScheme(room.w, room.h), { fixtures: [
  { id: 'r', type: 'riser', side: 'top', pos: 150 },
  { id: 's', type: 'sink', side: 'top', pos: 1200 },
] });
const pipe = (kind, size, ...pts) => ({ id: kind + pts.length, kind, size, pts: pts.map(([x, y]) => ({ x, y })) });
const out = (s, id, kind) => C.schemeOutlets(s).find(o => o.f === id && o.kind === kind);

test('схема: прибор встает к ближайшей стене и не выходит за углы', () => {
  assert.deepEqual(C.placeFixture(room, 'sink', 1203, 200), { side: 'top', pos: 1200 });
  assert.deepEqual(C.placeFixture(room, 'sink', 100, 900), { side: 'left', pos: 900 });
  assert.deepEqual(C.placeFixture(room, 'sink', 2390, 1500), { side: 'right', pos: 1500 });
  assert.deepEqual(C.placeFixture(room, 'sink', 20, 5), { side: 'top', pos: 300 });
  assert.equal(C.placeFixture(room, 'bath', 1500, 1790).pos, 1550, 'почти в углу — встает в угол');
  assert.equal(C.placeFixture({ w: 1500, h: 1800 }, 'bath', 700, 0).pos, 750, 'ванна длиннее стены — по центру');
});

test('схема: горячая слева, холодная справа, если стоять лицом к прибору, у любой стены', () => {
  // Лицом к стене: вправо — это «верх, если стена слева» и «низ, если стена справа»
  const at = side => { const o = C.fixtureOutlets(room, { id: 'x', type: 'sink', side, pos: 900 }); return { h: o.find(q => q.kind === 'hot'), c: o.find(q => q.kind === 'cold') }; };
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
  assert.deepEqual(C.routePipe(room, { x: 150, y: 50 }, { x: 2350, y: 900 }), [{ x: 2350, y: 50 }, { x: 2350, y: 900 }]);
  assert.deepEqual(C.routePipe(room, { x: 150, y: 50 }, { x: 900, y: 50 }), [{ x: 900, y: 50 }]);
  assert.deepEqual(C.cleanPts([{ x: 0, y: 50 }, { x: 500, y: 50 }, { x: 500, y: 50 }, { x: 900, y: 50 }, { x: 900, y: 300 }]),
    [{ x: 0, y: 50 }, { x: 900, y: 50 }, { x: 900, y: 300 }]);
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
  s = C.updateFixture(s, 's', { pos: 1600 });
  assert.deepEqual(s.pipes[0].pts, [{ x: 150, y: 50 }, { x: 1675, y: 50 }]);
  s = C.updateFixture(s, 's', { side: 'right', pos: 900 });
  const pts = s.pipes[0].pts, o = out(s, 's', 'cold');
  assert.deepEqual(pts[pts.length - 1], { x: o.x, y: o.y });
  C.segsOf(pts).forEach(([a, b]) => assert.ok(a.x === b.x || a.y === b.y, 'только вдоль стен'));
  assert.ok(!C.schemeTotals(s).missing.some(q => q.kind === 'cold'));
});

test('схема: новый размер комнаты двигает трубы у правой и нижней стены', () => {
  const s = base();
  s.pipes = [pipe('cold', 'Ø20', [150, 50], [2350, 50], [2350, 1750])];
  assert.deepEqual(C.resizeRoom(s, 3000, 2000).pipes[0].pts, [{ x: 150, y: 50 }, { x: 2950, y: 50 }, { x: 2950, y: 1950 }]);
  assert.deepEqual(s.room, room, 'исходная схема не меняется');
});

test('схема: хранится в объекте и переживает резервную копию', () => {
  const job = { id: 'j', name: 'Кв. 1', items: [], works: [], updatedAt: 5, scheme: base() };
  const copy = C.backupJobs(JSON.parse(JSON.stringify({ jobs: [job] })));
  assert.deepEqual(C.mergeJobs([], copy).jobs[0].scheme, job.scheme);
});
