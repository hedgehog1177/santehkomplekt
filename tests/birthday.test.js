// Тест поздравления: показывать весь день рождения по часам телефона, каждый год.
// Запуск из папки pwa: node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core.js');

// Месяцы в Date считаются с нуля: 10 — ноябрь
test('день рождения: весь день 9 ноября по местному времени, каждый год', () => {
  [[2026, 10, 9, 0, 0], [2026, 10, 9, 12, 0], [2026, 10, 9, 23, 59], [2027, 10, 9, 8, 0]]
    .forEach(a => assert.ok(C.isBirthday(new Date(...a)), a.join('-')));
  [[2026, 10, 8, 23, 59], [2026, 10, 10, 0, 0], [2026, 9, 9, 12, 0], [2026, 11, 9, 12, 0]]
    .forEach(a => assert.ok(!C.isBirthday(new Date(...a)), a.join('-')));
});
