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
  const rooms = base().rooms, at = (t, x, y) => { const f = C.placeFixture(rooms, t, { x, y }); return [f.side, f.x, f.y]; };
  assert.deepEqual(at('sink', 1203, 200), ['top', 1200, 0]);
  assert.deepEqual(at('sink', 100, 900), ['left', 0, 900]);
  assert.deepEqual(at('sink', 2390, 1200), ['right', 2400, 1200]);
  assert.deepEqual(at('sink', 20, 5), ['top', 300, 0]);
  assert.deepEqual(at('bath', 1500, 1790), ['bottom', 1550, 1800], 'почти в углу — встает в угол');
  const small = C.addRoom(C.emptyScheme(), 'a', '', 1500, 1800).rooms;
  assert.equal(C.placeFixture(small, 'bath', { x: 700, y: 0 }).x, 750, 'ванна длиннее стены — по центру');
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
  s.fixtures.push(Object.assign({ id: 'u', type: 'toilet' }, C.placeFixture(s.rooms, 'toilet', { x: 60, y: 2500 })));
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
