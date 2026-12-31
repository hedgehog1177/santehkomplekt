(function () {
'use strict';
const { useState, useEffect, useMemo, useRef } = React;
const html = htm.bind(React.createElement);
// Каталог и правила работы со списком — в core.js (там же их проверяют тесты)
const {
  CATALOG, OWN, GROUP_ORDER, GROUP_NAME, PARTS, PART_BY_ID, UNITS, PRESETS,
  keyOf, fmtQty, parseQty, plural, unitFor, qtyUnit, unitPer, fullName, findItem, groupOf, sortedGroups,
  initialSize, formFor, switchSize, qtyForm, rowState,
  applyItem, restoreItem, stepQty, bumpJob, normalizeJob, backupJobs, mergeJobs,
  WORK_UNITS, DEFAULT_WORKS, CURRENCY, parsePrice, fmtMoney, priceInput, workEntry, lineSum, worksTotal,
  filterWorks, mergeWorkLists, buildClientText, buildPriceListText,
  PIN_LEN, pinLockedOnStart, pinLockedOnReturn, pinFail, pinWait, makePinRecord, checkPin,
  isBirthday,
  PIPE_KINDS, FIXTURES, SCHEME_RESERVE, ROOM_NAMES, emptyScheme, migrateScheme,
  wallsOf, wallOf, wallDist, inRoom, boundsOf, isRect, addRoom, removeRoom, moveRoom, snapRoom, shiftWall, snapWallAt, resizeWall, notchWall,
  placeFixture, freePlace, seatOnWall, fixtureClash, fixtureBox, fixtureW, fixtureD, fixturePoint, fixtureOutlets, schemeOutlets, updateFixture,
  segsOf, segLen, pipeLen, nearestOnSeg, snapPoint, routePipe, cleanPts, schemeTotals, metersWithReserve,
  WATER_MATS, schemeParts, applySchemeParts,
} = SantehCore;

const fuse = new Fuse(PARTS.map(x => Object.assign({}, x, { sizesText: x.sizes.join(' '), groupName: GROUP_NAME[x.group] })), {
  keys: [{ name: 'name', weight: 3 }, { name: 'alias', weight: 2 }, { name: 'sizesText', weight: 1 }, { name: 'groupName', weight: 1 }, { name: 'spec', weight: 0.5 }],
  threshold: 0.38, ignoreLocation: true, minMatchCharLength: 2,
});
// Поиск включается с 2 символов или с одного знака дроби дюймов
const FRACTION = /^[½¾¼⅜⅝⅞]$/;
const isSearchQuery = q => q.length >= 2 || FRACTION.test(q);
const SEARCH_LIMIT = 40;
const UNDO_MS = 5000; // сколько держится «Вернуть» после удаления позиции

/* ---------- Утилиты ---------- */
const uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
// Прокрутка к группе каталога так, чтобы её заголовок оказался сразу под липкой шапкой (высота шапки меняется)
function scrollToGroup(id) {
  const el = document.getElementById('g-' + id);
  if (!el) return;
  const top = document.querySelector('.top');
  const offset = (top ? top.getBoundingClientRect().bottom : 0) + 8;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
}
// Размер для экрана: знаки дробей дюйма (½ ¾…) крупнее и обычным шрифтом — в моноширинном они сжаты в одну клетку
const sizeView = s => String(s).split(/([½¾¼⅜⅝⅞])/).map((p, k) => (k % 2 ? html`<span class="frac" key=${k}>${p}</span>` : p));
const today = () => new Date().toLocaleDateString('ru-RU');
const lsGet = k => Platform.storage.get(k);
const lsSet = (k, v) => Platform.storage.set(k, v);
const lsJSON = k => { try { return JSON.parse(lsGet(k) || 'null'); } catch (e) { return null; } };
// Память на время сеанса (до закрытия приложения): отметка «пин уже вводили» и время сворачивания.
// sessionStorage есть и в браузере, и во встроенном браузере Android-приложения
const ss = {
  get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* без памяти сеанса пин спросят чаще — не страшно */ } },
  del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* то же */ } },
};
const PIN_KEY = 'santeh.pin.v1', PIN_TRIES_KEY = 'santeh.pin.tries';

/* ---------- Иконки ---------- */
const IconSearch = () => html`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
const IconChev = () => html`<svg class="chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m7 10 5 5 5-5"/></svg>`;
const IconBook = () => html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h6v14H4zM14 5h6v14h-6z"/><path d="M6 9h2M16 9h2M6 12h2M16 12h2"/></svg>`;
const IconTool = () => html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/></svg>`;
const IconGear = () => html`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`;
const IconList = () => html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/></svg>`;

/* ---------- Мелкие компоненты ---------- */
function Sheet({ onClose, label, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    if (ref.current) ref.current.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return html`<div class="scrim" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
    <div class="sheet" role="dialog" aria-modal="true" aria-label=${label} tabIndex="-1" ref=${ref}>
      <div class="grab"></div>
      ${children}
    </div>
  </div>`;
}

function ConfirmButton({ label, confirmLabel, onConfirm, className, disabled }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 3500); return () => clearTimeout(t); }, [armed]);
  return html`<button type="button" disabled=${disabled} className=${'btn danger ' + (armed ? 'armed ' : '') + (className || '')}
    onClick=${() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}>${armed ? confirmLabel : label}</button>`;
}

function QtyInput({ value, onChange, unit }) {
  const n = parseQty(value, unit);
  const step = 1;
  return html`<div class="big">
    <button type="button" aria-label="Меньше" onClick=${() => onChange(fmtQty(Math.max(0, n - step)))}>−</button>
    <label class="val">
      <input id="qty-input" inputMode="decimal" enterKeyHint="done" autoComplete="off" aria-label="Количество" value=${value}
        onFocus=${e => e.target.select()} onChange=${e => onChange(e.target.value)} />
      <span class="unit">${unitFor(n, unit)}</span>
    </label>
    <button type="button" aria-label="Больше" onClick=${() => onChange(fmtQty(n + step))}>+</button>
  </div>
  <div class="presets" aria-label="Быстрый выбор">
    ${(PRESETS[unit] || PRESETS['шт']).map(v => html`<button type="button" key=${v} onClick=${() => onChange(fmtQty(v))}>${v}</button>`)}
  </div>`;
}

/* ---------- Окно выбора количества ---------- */
function QtySheet({ part, job, lockedSize, tapped, onClose, onSave, readOnly }) {
  const sizes = lockedSize !== undefined ? [lockedSize] : part.sizes;
  const [start] = useState(() => { const s = initialSize(part, job.items, lockedSize, tapped); return { size: s, form: formFor(job.items, part.id, s) }; });
  const [size, setSize] = useState(start.size);
  const [qty, setQty] = useState(start.form.qty);
  const [note, setNote] = useState(start.form.note);
  // Введённое, но не сохранённое по каждому размеру — чтобы переключение размеров его не сбрасывало
  const drafts = useRef({});
  const pick = s => {
    const r = switchSize(drafts.current, size, { qty, note }, s, job.items, part.id);
    drafts.current = r.drafts;
    setSize(s); setQty(r.form.qty); setNote(r.form.note);
  };
  const f = qtyForm(part, job.items, size, qty, readOnly);
  const save = () => onSave({ pid: part.id, name: part.name, size, unit: part.unit, group: part.group }, f.n, note.trim());
  return html`<${Sheet} onClose=${onClose} label=${part.name}><form onSubmit=${e => { e.preventDefault(); if (f.canSave) save(); }}>
    <h3>${part.name}</h3>
    ${part.spec ? html`<div class="sub">${part.spec}</div>` : null}
    ${sizes.length > 1 || sizes[0] ? html`<div class="field">
      <span class="lbl">Размер</span>
      <div class="sizes">${sizes.map(s => { const e = findItem(job.items, part.id, s); return html`<button type="button" key=${s} className="size" aria-pressed=${s === size}
        onClick=${() => pick(s)}>${sizeView(s)}${e ? html`<span class="dot">${fmtQty(e.qty)}</span>` : null}</button>`; })}</div>
    </div>` : null}
    <div class="field"><span class="lbl">Количество</span><${QtyInput} value=${qty} onChange=${setQty} unit=${part.unit} /></div>
    <div class="field"><label class="lbl" htmlFor="qty-note">Примечание</label>
      <input id="qty-note" enterKeyHint="done" placeholder="Например: хром, белый, производитель" value=${note} onChange=${e => setNote(e.target.value)} /></div>
    <div class="sheet-actions">
      <button type="submit" className="btn primary block" disabled=${!f.canSave}>${f.label}</button>
      ${f.existing ? html`<button type="button" className="btn danger block" disabled=${readOnly} onClick=${() => onSave({ pid: part.id, size }, 0)}>Убрать из списка</button>` : null}
    </div>
  </form><//>`;
}

/* ---------- Своя позиция ---------- */
function OwnSheet({ onClose, onSave, readOnly, initialName }) {
  const [name, setName] = useState(initialName || '');
  const [size, setSize] = useState('');
  const [unit, setUnit] = useState('шт');
  const [group, setGroup] = useState(OWN.id);
  const [qty, setQty] = useState('1');
  const [note, setNote] = useState('');
  const n = parseQty(qty, unit);
  const ok = name.trim() && n > 0 && !readOnly;
  const save = () => onSave({ pid: 'own-' + uid(), name: name.trim(), size: size.trim(), unit, group }, n, note.trim());
  return html`<${Sheet} onClose=${onClose} label="Своя позиция"><form onSubmit=${e => { e.preventDefault(); if (ok) save(); }}>
    <h3>Своя позиция</h3>
    <div class="sub">Для того, чего нет в каталоге</div>
    <div class="field"><label class="lbl" htmlFor="own-name">Наименование</label>
      <input id="own-name" enterKeyHint="done" value=${name} onChange=${e => setName(e.target.value)} placeholder="Например: Насос циркуляционный 25-40" /></div>
    <div class="two">
      <div class="field"><label class="lbl" htmlFor="own-size">Размер</label>
        <input id="own-size" enterKeyHint="done" value=${size} onChange=${e => setSize(e.target.value)} placeholder=${'½", Ø20…'} /></div>
      <div class="field"><label class="lbl" htmlFor="own-unit">Ед. изм.</label>
        <select id="own-unit" value=${unit} onChange=${e => setUnit(e.target.value)}>${UNITS.map(u => html`<option key=${u} value=${u}>${u}</option>`)}</select></div>
    </div>
    <div class="field"><label class="lbl" htmlFor="own-group">Группа</label>
      <select id="own-group" value=${group} onChange=${e => setGroup(e.target.value)}>
        ${GROUP_ORDER.map(g => html`<option key=${g} value=${g}>${GROUP_NAME[g]}</option>`)}
      </select></div>
    <div class="field"><span class="lbl">Количество</span><${QtyInput} value=${qty} onChange=${setQty} unit=${unit} /></div>
    <div class="field"><label class="lbl" htmlFor="own-note">Примечание</label>
      <input id="own-note" enterKeyHint="done" value=${note} onChange=${e => setNote(e.target.value)} /></div>
    <button type="submit" className="btn primary block" disabled=${!ok}>Добавить в список · ${qtyUnit(n, unit)}</button>
  </form><//>`;
}

/* ---------- Объекты ---------- */
// Версия, которая реально работает на устройстве (по офлайн-кэшу) — для поддержки: «какая у тебя версия?»
function AppVersion() {
  const [v, setV] = useState(null);
  useEffect(() => { let alive = true; Platform.getVersion().then(x => { if (alive) setV(x); }); return () => { alive = false; }; }, []);
  return v ? html`<p class="app-version">${v}</p>` : null;
}

function RestoreButton({ onRestore }) {
  return html`<label className="btn" style=${{ justifyContent: 'center' }}>Загрузить из файла
    <input id="restore-file" type="file" accept=".json,application/json" hidden onChange=${e => { const f = e.target.files[0]; e.target.value = ''; if (f) onRestore(f); }} /></label>`;
}

function JobsSheet({ jobs, currentId, onPick, onCreate, onRename, onDelete, onClose, readOnly, onRestore }) {
  const cur = jobs.find(j => j.id === currentId);
  const [mode, setMode] = useState(jobs.length ? 'list' : 'new');
  const [name, setName] = useState(mode === 'edit' && cur ? cur.name : '');
  const [addr, setAddr] = useState('');
  const startEdit = () => { setName(cur.name); setAddr(cur.address || ''); setMode('edit'); };
  if (mode !== 'list') {
    const isEdit = mode === 'edit';
    const ok = name.trim() && !readOnly;
    const submit = () => { isEdit ? onRename(cur.id, name.trim(), addr.trim()) : onCreate(name.trim(), addr.trim()); };
    return html`<${Sheet} onClose=${onClose} label=${isEdit ? 'Объект' : 'Новый объект'}><form onSubmit=${e => { e.preventDefault(); if (ok) submit(); }}>
      <h3>${isEdit ? 'Данные объекта' : 'Новый объект'}</h3>
      <div class="field"><label class="lbl" htmlFor="job-name">Название</label>
        <input id="job-name" enterKeyHint="done" value=${name} onChange=${e => setName(e.target.value)} placeholder="Кв. 45, санузел и кухня" /></div>
      <div class="field"><label class="lbl" htmlFor="job-addr">Адрес и контакт</label>
        <input id="job-addr" enterKeyHint="done" value=${addr} onChange=${e => setAddr(e.target.value)} placeholder="ул. Садовая, 12 — Ирина, +7…" /></div>
      <div class="sheet-actions">
        <button type="submit" className="btn primary block" disabled=${!ok}>${isEdit ? 'Сохранить' : 'Создать объект'}</button>
        ${jobs.length ? html`<button type="button" className="btn block" onClick=${() => setMode('list')}>Назад к объектам</button>` : null}
        ${isEdit ? html`<${ConfirmButton} className="block" disabled=${readOnly} label="Удалить объект" confirmLabel="Нажмите ещё раз, чтобы удалить объект и список" onConfirm=${() => onDelete(cur.id)} />` : null}
      </div>
      ${!jobs.length ? html`<div class="field">
        <span class="lbl">Есть резервная копия?</span>
        <${RestoreButton} onRestore=${onRestore} />
        <span class="sub" style=${{ marginTop: 0, fontSize: '13px' }}>Загрузите файл копии — объекты и списки вернутся.</span>
      </div>` : null}
    </form><//>`;
  }
  return html`<${Sheet} onClose=${onClose} label="Объекты">
    <h3>Объекты</h3>
    <div class="jobs">
      ${jobs.map(j => html`<button type="button" key=${j.id} className="jrow" aria-current=${j.id === currentId} onClick=${() => onPick(j.id)}>
        <span class="body"><span class="name">${j.name}</span>
          <span class="meta">${j.address ? j.address + ' · ' : ''}${jobCount(j)}</span></span>
        ${j.id === currentId ? html`<span class="badge">открыт</span>` : null}
      </button>`)}
    </div>
    <div class="two">
      <button type="button" className="btn" disabled=${!cur || readOnly} onClick=${startEdit}>Изменить текущий</button>
      <button type="button" className="btn primary" disabled=${readOnly} onClick=${() => { setName(''); setAddr(''); setMode('new'); }}>+ Новый объект</button>
    </div>
  <//>`;
}

// Настройки: пин-код и резервная копия, внизу версия
function SettingsSheet({ jobs, onClose, onBackup, onRestore, pinOn, onPin }) {
  return html`<${Sheet} onClose=${onClose} label="Настройки">
    <h3>Настройки</h3>
    <div class="field card">
      <span class="lbl">Пин-код при входе</span>
      ${pinOn ? html`<div class="two">
          <button type="button" className="btn" onClick=${() => onPin('change')}>Изменить</button>
          <button type="button" className="btn" onClick=${() => onPin('off')}>Выключить</button>
        </div>` : html`<button type="button" className="btn block" onClick=${() => onPin('on')}>Включить пин-код</button>`}
      <span class="sub" style=${{ marginTop: 0, fontSize: '13px' }}>${pinOn
        ? 'Включен. Спрашивается при запуске и если приложение было свернуто дольше 10 минут.'
        : 'Чтобы дети не открыли списки. Спрашивается при запуске и если приложение было свернуто дольше 10 минут.'}</span>
    </div>
    <div class="field card">
      <span class="lbl">Резервная копия</span>
      <div class="two">
        <button type="button" className="btn" disabled=${!jobs.length} onClick=${onBackup}>Сохранить в файл</button>
        <${RestoreButton} onRestore=${onRestore} />
      </div>
      <span class="sub" style=${{ marginTop: 0, fontSize: '13px' }}>Списки хранятся только на этом телефоне. Файл копии можно перенести на другой телефон.</span>
    </div>
    <${AppVersion} />
  <//>`;
}

/* ---------- Текст для мессенджера ---------- */
const buildText = job => SantehCore.buildText(job, today());
// Окно с выделенным текстом, когда буфера обмена нет; заголовок — по содержимому
function TextSheet({ text, title = 'Текст списка', onClose }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) { ref.current.focus(); ref.current.select(); } }, []);
  return html`<${Sheet} onClose=${onClose} label=${title}>
    <h3>${title}</h3>
    <div class="sub">Буфер обмена недоступен. Текст выделен — скопируйте его вручную.</div>
    <textarea ref=${ref} className="textout" readOnly value=${text}></textarea>
  <//>`;
}

/* ---------- Пин-код ---------- */
// Точки и цифровые кнопки. Цифры можно вводить и с клавиатуры (на компьютере).
// onChange получает функцию-обновление, как setState
function PinPad({ value, onChange, disabled }) {
  useEffect(() => {
    const onKey = e => {
      if (disabled) return;
      if (/^\d$/.test(e.key)) { e.preventDefault(); onChange(v => (v.length < PIN_LEN ? v + e.key : v)); }
      else if (e.key === 'Backspace') { e.preventDefault(); onChange(v => v.slice(0, -1)); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [disabled]);
  const press = d => { if (!disabled) onChange(v => (v.length < PIN_LEN ? v + d : v)); };
  return html`<div class="pin">
    <div class="pin-dots" role="img" aria-label=${'Введено цифр: ' + value.length + ' из ' + PIN_LEN}>
      ${Array.from({ length: PIN_LEN }, (_, k) => html`<span key=${k} className=${'pin-dot' + (k < value.length ? ' on' : '')}></span>`)}
    </div>
    <div class="pin-keys">
      ${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => html`<button type="button" key=${d} disabled=${disabled} onClick=${() => press(d)}>${d}</button>`)}
      <span></span>
      <button type="button" disabled=${disabled} onClick=${() => press('0')}>0</button>
      <button type="button" aria-label="Стереть цифру" disabled=${disabled || !value} onClick=${() => onChange(v => v.slice(0, -1))}>⌫</button>
    </div>
  </div>`;
}

// Экран входа: пока пин не введён, списки не показываются
function PinScreen({ record, onUnlock }) {
  const [entry, setEntry] = useState('');
  const [tries, setTries] = useState(() => lsJSON(PIN_TRIES_KEY));
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  const [help, setHelp] = useState(false);
  const wait = pinWait(tries, now);
  useEffect(() => { if (!wait) return; const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, [wait > 0]);
  useEffect(() => {
    if (entry.length < PIN_LEN) return;
    let alive = true;
    const v = entry;
    checkPin(v, record).then(ok => {
      if (!alive) return;
      if (ok) { lsSet(PIN_TRIES_KEY, ''); onUnlock(); return; }
      const t = pinFail(tries, Date.now());
      setTries(t); lsSet(PIN_TRIES_KEY, JSON.stringify(t)); setNow(Date.now());
      setEntry(''); setError('Неверный пин-код');
    });
    return () => { alive = false; };
  }, [entry]);
  return html`<div class="pin-screen" role="dialog" aria-modal="true" aria-label="Вход по пин-коду">
    <img class="pin-logo" src="icons/icon-192.png" alt="" />
    <h1>Сантехкомплект</h1>
    <p class="pin-msg" role="status">${wait ? 'Слишком много попыток. Подождите ' + wait + ' с' : error || 'Введите пин-код'}</p>
    <${PinPad} value=${entry} onChange=${setEntry} disabled=${wait > 0} />
    <button type="button" className="pin-forgot" aria-expanded=${help} onClick=${() => setHelp(h => !h)}>Забыли пин-код?</button>
    ${help ? html`<div class="pin-help">
      <p>Пин-код нельзя восстановить. Снять его можно только вместе с данными приложения.</p>
      <p>Удалятся все объекты и прайс работ. Потом верните их из резервной копии: ⚙ вверху → «Загрузить из файла».</p>
    </div>` : null}
  </div>`;
}

// Окно настройки пина: включить (придумать и повторить), изменить или выключить (сначала текущий)
function PinSetupSheet({ mode, record, onDone, onClose }) {
  const [step, setStep] = useState(mode === 'on' ? 'new' : 'current');
  const [entry, setEntry] = useState('');
  const [first, setFirst] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (entry.length < PIN_LEN || busy) return;
    const v = entry;
    setEntry('');
    if (step === 'current') {
      setBusy(true);
      checkPin(v, record).then(ok => {
        setBusy(false);
        if (!ok) { setError('Неверный пин-код'); return; }
        setError('');
        if (mode === 'off') onDone(null); else setStep('new');
      });
    } else if (step === 'new') {
      setFirst(v); setError(''); setStep('repeat');
    } else if (v !== first) {
      setFirst(''); setError('Не совпадает. Придумайте пин-код заново'); setStep('new');
    } else {
      setBusy(true);
      makePinRecord(v).then(onDone);
    }
  }, [entry]);
  const title = mode === 'off' ? 'Выключить пин-код' : mode === 'change' ? 'Изменить пин-код' : 'Включить пин-код';
  const prompt = { current: 'Введите текущий пин-код', new: 'Придумайте пин-код из ' + PIN_LEN + ' цифр', repeat: 'Повторите пин-код' }[step];
  return html`<${Sheet} onClose=${onClose} label=${title}>
    <h3>${title}</h3>
    <p class="pin-msg" role="status">${error || prompt}</p>
    <${PinPad} value=${entry} onChange=${setEntry} disabled=${busy} />
    ${step !== 'current' ? html`<span class="sub" style=${{ marginTop: 0, fontSize: '13px' }}>Если забудете пин-код, снять его можно только вместе с данными приложения. Держите резервную копию.</span>` : null}
  <//>`;
}

/* ---------- Работы ---------- */
// «3 позиции · 2 работы»; объект только с работами — «2 работы»
function jobCount(j) {
  const n = j.items.length, m = (j.works || []).length;
  const parts = [n || !m ? n + ' ' + plural(n, 'позиция', 'позиции', 'позиций') : null, m ? m + ' ' + plural(m, 'работа', 'работы', 'работ') : null];
  return parts.filter(Boolean).join(' · ');
}
// Итог по работам для заголовка блока: «$3 000», «$3 000 + договорные», «договорная»
function worksTotalText(works) {
  const t = worksTotal(works);
  return t.unpriced === t.count ? 'договорная' : fmtMoney(t.sum) + (t.unpriced ? ' + договорные' : '');
}

// Вкладка «Работы»: свой прайс мастера. Нажатие на работу — добавить её в открытый объект
function WorksView({ list, job, query, onQuery, onPick, onNew, onSharePrice }) {
  const inJob = useMemo(() => { const m = {}; (job.works || []).forEach(i => { m[i.wid] = i; }); return m; }, [job]);
  const shown = filterWorks(list, query);
  const q = query.trim();
  return html`<div>
    <div class="summary">
      <h1>Мои работы</h1>
      <span class="count">${list.length} в прайсе</span>
    </div>
    <p class="works-hint">Нажмите на работу, чтобы добавить её в объект «${job.name}».</p>
    <div class="search">
      <${IconSearch} />
      <input id="works-search" type="search" placeholder="Поиск по работам" value=${query} onChange=${e => onQuery(e.target.value)} aria-label="Поиск по работам" />
      ${query ? html`<button type="button" className="clear" aria-label="Очистить поиск" onClick=${() => onQuery('')}>×</button>` : null}
    </div>
    ${shown.length ? html`<div class="card" style=${{ marginTop: '12px' }}>${shown.map(x => {
      const got = inJob[x.id];
      return html`<button type="button" key=${x.id} className="row" onClick=${() => onPick(x)}>
        <span class="body">
          <span class="name">${x.name}</span>
          <span class="spec">${x.price == null ? 'цена договорная' : fmtMoney(x.price) + ' / ' + x.unit}</span>
        </span>
        ${got ? html`<span class="badge">${qtyUnit(got.qty, got.unit)}</span>` : html`<span class="plus" aria-hidden="true">+</span>`}
      </button>`;
    })}</div>` : html`<p class="found">${list.length ? 'В прайсе ничего не нашлось.' : 'Прайс пуст.'}</p>`}
    <button type="button" className="add-own" onClick=${() => onNew(q)}>+ Новая работа${q ? ' «' + q + '»' : ''}</button>
    ${list.length ? html`<div class="actions"><button type="button" className="btn" onClick=${onSharePrice}>Отправить прайс</button></div>` : null}
  </div>`;
}

// Окно работы в объекте: цена для этого объекта, количество, примечание
function WorkSheet({ work, job, onClose, onSave, onEdit }) {
  const existing = (job.works || []).find(i => i.wid === work.id);
  const [qty, setQty] = useState(existing ? fmtQty(existing.qty) : '1');
  const [price, setPrice] = useState(priceInput(existing ? existing.price : work.price));
  const [note, setNote] = useState(existing ? existing.note || '' : '');
  const n = parseQty(qty, work.unit), p = parsePrice(price);
  // В прайсе цены ещё нет, а здесь её ввели — запоминаем и в прайсе, чтобы в следующий раз подставилась
  const remember = work.price == null && p != null && !!onEdit;
  const canSave = n > 0;
  const sum = p == null ? null : Math.round(n * p * 100) / 100;
  const save = () => onSave(workEntry(work, p), n, note.trim(), remember ? p : undefined);
  return html`<${Sheet} onClose=${onClose} label=${work.name}><form onSubmit=${e => { e.preventDefault(); if (canSave) save(); }}>
    <h3>${work.name}</h3>
    <div class="field"><label class="lbl" htmlFor="work-price">Цена за ${unitPer(work.unit)}, ${CURRENCY}</label>
      <input id="work-price" inputMode="decimal" enterKeyHint="done" autoComplete="off" placeholder="договорная" value=${price} onChange=${e => setPrice(e.target.value)} />
      ${remember ? html`<span class="sub" style=${{ marginTop: 0, fontSize: '13px' }}>Цена запомнится в прайсе</span>` : null}</div>
    <div class="field"><span class="lbl">Количество</span><${QtyInput} value=${qty} onChange=${setQty} unit=${work.unit} /></div>
    <div class="field"><label class="lbl" htmlFor="work-note">Примечание</label>
      <input id="work-note" enterKeyHint="done" placeholder="Например: без демонтажа" value=${note} onChange=${e => setNote(e.target.value)} /></div>
    <p class="work-sum">${sum == null ? 'Цена договорная' : 'Сумма: ' + fmtMoney(sum)}</p>
    <div class="sheet-actions">
      <button type="submit" className="btn primary block" disabled=${!canSave}>${existing ? 'Сохранить' : 'Добавить в объект'} · ${qtyUnit(n, work.unit)}</button>
      ${existing ? html`<button type="button" className="btn danger block" onClick=${() => onSave({ pid: 'w:' + work.id, size: '', name: work.name }, 0)}>Убрать из объекта</button>` : null}
      ${onEdit ? html`<button type="button" className="btn block" onClick=${onEdit}>Изменить в прайсе</button>` : null}
    </div>
  </form><//>`;
}

// Окно работы в прайсе: название, цена, единица; новая работа или правка
function EditWorkSheet({ work, initialName, onClose, onSave, onDelete }) {
  const [name, setName] = useState(work ? work.name : initialName || '');
  const [unit, setUnit] = useState(work ? work.unit : 'шт');
  const [price, setPrice] = useState(priceInput(work ? work.price : null));
  const ok = !!name.trim();
  const title = work ? 'Работа в прайсе' : 'Новая работа';
  return html`<${Sheet} onClose=${onClose} label=${title}><form onSubmit=${e => { e.preventDefault(); if (ok) onSave({ name: name.trim(), unit, price: parsePrice(price) }); }}>
    <h3>${title}</h3>
    <div class="field"><label class="lbl" htmlFor="wk-name">Название</label>
      <input id="wk-name" enterKeyHint="done" value=${name} onChange=${e => setName(e.target.value)} placeholder="Например: Замена смесителя" /></div>
    <div class="two">
      <div class="field"><label class="lbl" htmlFor="wk-price">Цена, ${CURRENCY}</label>
        <input id="wk-price" inputMode="decimal" enterKeyHint="done" autoComplete="off" placeholder="договорная" value=${price} onChange=${e => setPrice(e.target.value)} /></div>
      <div class="field"><label class="lbl" htmlFor="wk-unit">За</label>
        <select id="wk-unit" value=${unit} onChange=${e => setUnit(e.target.value)}>${WORK_UNITS.map(u => html`<option key=${u} value=${u}>${unitPer(u)}</option>`)}</select></div>
    </div>
    <span class="sub" style=${{ marginTop: 0, fontSize: '13px' }}>Пустая цена — «договорная». В объектах, куда работа уже добавлена, цена не изменится.</span>
    <div class="sheet-actions">
      <button type="submit" className="btn primary block" disabled=${!ok}>${work ? 'Сохранить' : 'Добавить в прайс'}</button>
      ${work ? html`<${ConfirmButton} className="block" label="Удалить из прайса" confirmLabel="Нажмите ещё раз, чтобы удалить из прайса" onConfirm=${onDelete} />` : null}
    </div>
  </form><//>`;
}

/* ---------- Каталог ---------- */
function CatalogView({ job, query, onPick, onOwn }) {
  const rowFor = part => {
    const r = rowState(part, job.items);
    return html`<button type="button" key=${part.id} className="row" onClick=${e => { const m = e.target.closest('.mark'); onPick(part, m ? m.dataset.size : undefined); }}>
      <span class="body">
        <span class="name">${part.name}</span>
        ${part.sizes[0] ? html`<span class="marks">${part.sizes.map(s => html`<span key=${s} data-size=${s} className=${'mark' + (r.onSizes.has(s) ? ' on' : '')}>${sizeView(s)}</span>`)}</span>` : (part.spec ? html`<span class="spec">${part.spec}</span>` : null)}
      </span>
      ${r.badge ? html`<span class="badge">${r.badge}</span>` : html`<span class="plus" aria-hidden="true">+</span>`}
    </button>`;
  };
  const q = query.trim();
  if (isSearchQuery(q)) {
    // Одиночная дробь (½, ¾…) — точный отбор по размерам: нечёткий поиск по одному символу не работает
    const all = FRACTION.test(q)
      ? PARTS.filter(x => x.sizes.some(s => s.includes(q)))
      : fuse.search(q).map(r => PART_BY_ID[r.item.id]);
    const res = all.slice(0, SEARCH_LIMIT);
    const found = !res.length ? 'В каталоге ничего не нашлось.'
      : all.length > res.length ? `Показаны первые ${res.length} из ${all.length} — уточните запрос` : 'Найдено: ' + res.length;
    return html`<div>
      <p class="found">${found}</p>
      ${res.length ? html`<div class="card" style=${{ marginTop: '8px' }}>${res.map(rowFor)}</div>` : null}
      <button type="button" className="add-own" onClick=${() => onOwn(q)}>+ Добавить «${q}» как свою позицию</button>
    </div>`;
  }
  return html`<div>
    ${CATALOG.map(g => html`<section class="group" id=${'g-' + g.id} key=${g.id}>
      <div class="group-h"><h2>${g.name}</h2><span>${g.items.length}</span></div>
      <div class="card">${g.items.map(rowFor)}</div>
    </section>`)}
    <button type="button" className="add-own" onClick=${() => onOwn('')}>+ Своя позиция, которой нет в каталоге</button>
  </div>`;
}

/* ---------- Список ---------- */
function ListView({ job, onEdit, onStep, onEditWork, onStepWork, onClientText, onClear, onCopy, onShare, onExcel, canExcel, readOnly, goCatalog, goWorks, onScheme }) {
  const works = (job.works || []).slice().sort((a, b) => (a.at || 0) - (b.at || 0));
  const hasItems = job.items.length > 0, hasWorks = works.length > 0;
  if (!hasItems && !hasWorks) {
    return html`<div class="empty">
      <h2>Список пока пуст</h2>
      <p>Откройте каталог, нажмите на нужную деталь и выберите количество. Позиция появится здесь, сгруппированная по разделам. Работы добавляются на вкладке «Работы».</p>
      <button type="button" className="btn primary" onClick=${goCatalog}>Открыть каталог</button>
      <button type="button" className="btn" onClick=${goWorks}>Добавить работу</button>
      <button type="button" className="btn" onClick=${onScheme}>Схема разводки</button>
      <a className="btn" href="help.html">Как пользоваться приложением</a>
    </div>`;
  }
  return html`<div>
    <div class="summary">
      <h1>${job.name}</h1>
      <span class="count">${jobCount(job)}</span>
    </div>
    <div class="actions">
      ${hasItems && onShare ? html`<button type="button" className="btn primary" onClick=${onShare}>Отправить</button>` : null}
      ${hasItems ? html`<button type="button" className=${onShare ? 'btn' : 'btn primary'} onClick=${onCopy}>Копировать текстом</button>` : null}
      ${hasItems && canExcel ? html`<button type="button" className="btn" onClick=${onExcel}>Excel</button>` : null}
      ${hasWorks ? html`<button type="button" className=${hasItems ? 'btn' : 'btn primary'} onClick=${onClientText}>Работы клиенту</button>` : null}
      <button type="button" className="btn" onClick=${onScheme}>Схема</button>
      <${ConfirmButton} label="Очистить" confirmLabel="Точно очистить?" disabled=${readOnly} onConfirm=${onClear} />
    </div>
    ${sortedGroups(job.items).map(g => html`<section class="group" key=${g.id}>
      <div class="group-h"><h2>${g.name}</h2><span>${g.items.length}</span></div>
      <div class="card">${g.items.map(i => html`<div class="lrow" key=${i.key}>
        <button type="button" className="body" onClick=${() => onEdit(i)}>
          <span class="name">${i.name}${i.size ? html` <span class="mark">${sizeView(i.size)}</span>` : null}</span>
          ${i.note ? html`<span class="note">${i.note}</span>` : null}
        </button>
        <div class="step">
          <button type="button" aria-label=${'Уменьшить: ' + fullName(i)} disabled=${readOnly} onClick=${() => onStep(i, -1)}>−</button>
          <span class="v">${fmtQty(i.qty)}<small>${unitFor(i.qty, i.unit)}</small></span>
          <button type="button" aria-label=${'Увеличить: ' + fullName(i)} disabled=${readOnly} onClick=${() => onStep(i, 1)}>+</button>
        </div>
      </div>`)}</div>
    </section>`)}
    ${hasWorks ? html`<section class="group" key="works">
      <div class="group-h"><h2>Работы</h2><span>${worksTotalText(works)}</span></div>
      <div class="card">${works.map(i => html`<div class="lrow" key=${i.key}>
        <button type="button" className="body" onClick=${() => onEditWork(i)}>
          <span class="name">${i.name}</span>
          <span class="note">${i.price == null ? 'цена договорная' : fmtMoney(i.price) + ' × ' + fmtQty(i.qty) + ' = ' + fmtMoney(lineSum(i))}</span>
          ${i.note ? html`<span class="note">${i.note}</span>` : null}
        </button>
        <div class="step">
          <button type="button" aria-label=${'Уменьшить: ' + i.name} disabled=${readOnly} onClick=${() => onStepWork(i, -1)}>−</button>
          <span class="v">${fmtQty(i.qty)}<small>${unitFor(i.qty, i.unit)}</small></span>
          <button type="button" aria-label=${'Увеличить: ' + i.name} disabled=${readOnly} onClick=${() => onStepWork(i, 1)}>+</button>
        </div>
      </div>`)}</div>
    </section>` : null}
  </div>`;
}


/* ---------- Схема разводки ---------- */
const mText = mm => (Math.round(mm / 10) / 100).toFixed(2).replace('.', ',') + ' м';
const cmText = mm => String(Math.round(mm) / 10).replace('.', ',');
// Поле в сантиметрах → мм; не число или вне пределов — null
const cmParse = (v, min, max) => { const n = Number(String(v).trim().replace(',', '.')); return String(v).trim() && n >= min && n <= max ? Math.round(n * 10) : null; };
const KINDS = Object.keys(PIPE_KINDS);
// Рисунок прибора в его координатах: u вдоль стены от середины, v вглубь комнаты. Один и тот же для экрана и для картинки
const FIXTURE_ART = {
  sink: [['r', -230, 120, 460, 270, 110]],
  kitchen: [['r', -320, 140, 640, 380, 50]],
  bath: [['r', -790, 60, 1580, 580, 180]],
  shower: [['r', -400, 50, 800, 800, 60]],
  toilet: [['r', -180, 10, 360, 170, 30], ['e', 0, 410, 165, 215]],
  washer: [['e', 0, 300, 190, 190]],
  boiler: [['e', 0, 225, 205, 205]],
  riser: [],
};
// Имя пишется внутри прибора, а у маленького стояка — рядом, чтобы не закрыть выводы
const namePoint = f => fixturePoint(f, 0, fixtureD(f) * (f.type === 'riser' ? 1.35 : .7));
function fixtureShapes(f) {
  const t = FIXTURES[f.type], kw = fixtureW(f) / t.w, kd = fixtureD(f) / t.d; // рисунок тянется вместе с размером
  return [['r', -t.w / 2, 0, t.w, t.d, 40]].concat(FIXTURE_ART[f.type]).map(q => [q[0], q[1] * kw, q[2] * kd, q[3] * kw, q[4] * kd, q[5]]);
}
// Отметки обходов: горбики на самом длинном участке трубы. Возвращает середины и направление
function bypassMarks(p) {
  if (!p.by) return [];
  const g = segsOf(p.pts).slice().sort((a, b) => segLen(b) - segLen(a))[0];
  return Array.from({ length: p.by }, (_, i) => { const t = (i + 1) / (p.by + 1); return { x: g[0].x + (g[1].x - g[0].x) * t, y: g[0].y + (g[1].y - g[0].y) * t, flat: g[0].y === g[1].y }; });
}
const clashText = (f, c) => (c.other ? 'Здесь уже стоит ' + FIXTURES[c.other.type].name.toLowerCase() : FIXTURES[f.type].name + ': здесь не помещается');
// Матрица из координат прибора в координаты плана
const fixtureMatrix = f => { const o = fixturePoint(f, 0, 0), u = fixturePoint(f, 1, 0), v = fixturePoint(f, 0, 1); return [u.x - o.x, u.y - o.y, v.x - o.x, v.y - o.y, o.x, o.y]; };
// Размер стены пишется снаружи, а если там соседняя комната — внутри; pad — отступ в мм
function wallLabel(rooms, w, pad) {
  const mid = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 }, d = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] }[w.side];
  const at = k => ({ x: mid.x + d[0] * k, y: mid.y + d[1] * k });
  return rooms.some(r => inRoom(r, at(pad)) || inRoom(r, at(pad * 1.9))) ? at(-pad) : at(pad);
}
// Место для названия комнаты: где свободнее от стен, приборов и труб
function roomCenter(room, s) {
  const b = boundsOf([room]), list = [];
  for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) list.push({ x: b.x + b.w * i / 10, y: b.y + b.h * j / 10 });
  const lines = s.pipes.reduce((a, p) => a.concat(segsOf(p.pts)), []);
  const boxes = s.fixtures.map(fixtureBox).map(b2 => [{ x: b2.x0, y: b2.y0 }, { x: b2.x1, y: b2.y1 }]);
  const free = p => Math.min.apply(null, wallsOf(room).map(w => wallDist(p, w)).concat(lines.concat(boxes).map(g => { const n = nearestOnSeg(p, g); return Math.hypot(n.x - p.x, n.y - p.y); })));
  return list.filter(p => inRoom(room, p)).map(p => ({ p, d: free(p) })).sort((a, c) => c.d - a.d)[0].p;
}

// Схема картинкой: светлый лист с названием объекта, планом и метражом
async function schemePicture(job, s) {
  const W = 1600, pad = 90, b = boundsOf(s.rooms), totals = schemeTotals(s);
  const k = Math.min((W - 2 * pad - 120) / b.w, 1500 / b.h, .6), planH = b.h * k, top = job.address ? 290 : 240;
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.width = W; cv.height = Math.round(top + planH + 150 + Math.max(1, totals.rows.length) * 58 + 110);
  const color = { cold: '#1f7fd0', hot: '#d63b30', sewer: '#7b878f' }, ink = '#13222c', soft = '#5a6b76';
  try { await Promise.all(['400 30px "Golos Text"', '700 30px "Golos Text"'].map(f => document.fonts.load(f, 'Схема'))); } catch (e) { /* без шрифта — системный */ }
  const text = (t, x, y, size, o = {}) => {
    g.font = (o.bold ? 700 : 400) + ' ' + size + 'px "Golos Text", sans-serif'; g.textAlign = o.align || 'left'; g.textBaseline = 'middle';
    if (o.halo) { g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = o.halo; g.strokeText(t, x, y); }
    g.fillStyle = o.color || ink; g.fillText(t, x, y);
  };
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, cv.height);
  text('Схема разводки', pad, 84, 30, { color: soft });
  text(job.name, pad, 136, 52, { bold: true });
  if (job.address) text(job.address, pad, 192, 32, { color: soft });
  text(today(), W - pad, 84, 30, { color: soft, align: 'right' });
  const X = x => (W - b.w * k) / 2 + (x - b.x) * k, Y = y => top + (y - b.y) * k;
  const line = (pts, close) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); if (close) g.closePath(); };
  g.lineJoin = 'miter'; g.lineCap = 'round';
  s.rooms.forEach(r => { line(r.pts, true); g.fillStyle = '#fafbfc'; g.fill(); g.lineWidth = 9; g.strokeStyle = ink; g.stroke(); });
  s.fixtures.forEach(f => {
    const m = fixtureMatrix(f);
    fixtureShapes(f).forEach((q, i) => {
      g.save(); g.translate(X(0), Y(0)); g.scale(k, k); g.transform.apply(g, m);
      g.beginPath();
      if (q[0] === 'r') g.roundRect(q[1], q[2], q[3], q[4], q[5]); else g.ellipse(q[1], q[2], q[3], q[4], 0, 0, 7);
      g.restore();
      if (!i) { g.fillStyle = '#eef2f4'; g.fill(); }
      g.lineWidth = i ? 2 : 3; g.strokeStyle = '#93a5b0'; g.stroke();
    });
  });
  g.lineJoin = 'round';
  s.pipes.forEach(p => { line(p.pts); g.lineWidth = p.kind !== 'sewer' ? 8 : p.size === 'Ø110' ? 20 : 13; g.strokeStyle = color[p.kind]; g.stroke(); });
  s.pipes.forEach(p => bypassMarks(p).forEach(m => {
    const x = X(m.x), y = Y(m.y), r = 15;
    g.lineCap = 'butt'; g.beginPath(); if (m.flat) { g.moveTo(x - r, y); g.lineTo(x + r, y); } else { g.moveTo(x, y - r); g.lineTo(x, y + r); } g.lineWidth = p.kind === 'sewer' ? 22 : 10; g.strokeStyle = '#fafbfc'; g.stroke();
    g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, m.flat ? Math.PI : -Math.PI / 2, m.flat ? 0 : Math.PI / 2); g.lineWidth = 8; g.strokeStyle = color[p.kind]; g.stroke();
  }));
  schemeOutlets(s).forEach(o => { g.beginPath(); g.arc(X(o.x), Y(o.y), 10, 0, 7); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 5; g.strokeStyle = color[o.kind]; g.stroke(); });
  s.rooms.forEach(r => { const c = roomCenter(r, s); text(r.name, X(c.x), Y(c.y), 34, { color: '#93a5b0', align: 'center', halo: '#fafbfc' }); });
  s.fixtures.forEach(f => { const c = namePoint(f); text(FIXTURES[f.type].name, X(c.x), Y(c.y), 26, { align: 'center', halo: '#eef2f4' }); });
  s.rooms.forEach(r => wallsOf(r).filter(w => w.len * k > 60).forEach(w => { const p = wallLabel(s.rooms, w, 36 / k); text(cmText(w.len), X(p.x), Y(p.y), 28, { align: 'center', color: soft, halo: '#ffffff' }); }));
  let y = top + planH + 110;
  text('Размеры в сантиметрах. Длина труб с подъемами к выводам и запасом ' + SCHEME_RESERVE + '%:', pad, y, 28, { color: soft });
  y += 62;
  totals.rows.forEach(r => {
    g.fillStyle = color[r.kind]; g.fillRect(pad, y - 6, 70, 12);
    text(PIPE_KINDS[r.kind].name + ' ' + r.size, pad + 96, y, 34); text(fmtQty(metersWithReserve(r.mm)) + ' м', pad + 560, y, 34, { bold: true });
    y += 58;
  });
  if (!totals.rows.length) text('Трубы не проведены', pad, y, 34);
  return new Promise(res => cv.toBlob(res, 'image/png'));
}

const cmField = (label, val, set, ph) => html`<label class="field"><span class="lbl">${label}</span><input inputMode="decimal" autoComplete="off" value=${val} placeholder=${ph || ''} onChange=${e => set(e.target.value)} /></label>`;
// Комната: новая или название и размер существующей. У комнаты сложной формы размеры меняются по стенам
// Ошибка в окнах схемы пишется под заголовком: внизу ее закрывает клавиатура
function RoomSheet({ room, name0, onSave, onDelete, onClose }) {
  const b = room && boundsOf([room]), sized = !room || isRect(room);
  const [name, setName] = useState(room ? room.name : name0);
  const [w, setW] = useState(b ? cmText(b.w) : '');
  const [h, setH] = useState(b ? cmText(b.h) : '');
  const [err, setErr] = useState('');
  const v = { name: name.trim(), w: cmParse(w, 60, 2000), h: cmParse(h, 60, 2000) }, ok = v.name && (!sized || (v.w && v.h));
  return html`<${Sheet} onClose=${onClose} label="Комната">
    <h3>${room ? 'Комната' : 'Новая комната'}</h3>
    ${err ? html`<p class="sch-err" role="alert">${err}</p>` : null}
    <form onSubmit=${e => { e.preventDefault(); if (ok) setErr(onSave(v) || ''); }}>
      <label class="field"><span class="lbl">Название</span><input autoComplete="off" value=${name} onChange=${e => setName(e.target.value)} /></label>
      <div class="sch-names">${ROOM_NAMES.map(n => html`<button type="button" key=${n} className="chip" onClick=${() => setName(n)}>${n}</button>`)}</div>
      ${sized ? html`<div class="sch-two">${cmField('Ширина, см', w, setW, '170')}${cmField('Длина, см', h, setH, '240')}</div>`
        : html`<p class="sub">Размеры этой комнаты меняются по стенам: нажмите на стену.</p>`}
      <button type="submit" className="btn primary block" disabled=${!ok}>${room ? 'Сохранить' : 'Добавить'}</button>
      ${onDelete ? html`<${ConfirmButton} label="Удалить комнату" confirmLabel="Удалить вместе с приборами?" className="btn danger" onConfirm=${onDelete} />` : null}
    </form>
  </${Sheet}>`;
}
// Стена: длина, ниша наружу или выступ внутрь. Выступ от самого угла превращает комнату в Г-образную
function WallSheet({ scheme, room, wall, onSave, onClose }) {
  const [len, setLen] = useState(cmText(wall.len));
  const [cut, setCut] = useState(null);
  const [from, setFrom] = useState('0');
  const [width, setWidth] = useState('');
  const [depth, setDepth] = useState('');
  const [err, setErr] = useState('');
  const n = { len: cmParse(len, 5, 2000), from: cmParse(from, 0, 2000), width: cmParse(width, 5, 2000), depth: cmParse(depth, 5, 2000) };
  const ok = cut ? n.from != null && n.width && n.depth : n.len;
  const submit = e => {
    e.preventDefault();
    if (!ok) return;
    const next = cut ? notchWall(scheme, room.id, wall.i, n.from, n.width, n.depth, cut === 'in') : resizeWall(scheme, room.id, wall.i, n.len);
    if (next) onSave(next); else setErr('Не помещается: проверьте размеры и соседние стены');
  };
  const pick = v => { setCut(x => (x === v ? null : v)); setErr(''); };
  return html`<${Sheet} onClose=${onClose} label="Стена">
    <h3>Стена ${cmText(wall.len)} см</h3>
    <p class="sub">${room.name}</p>
    ${err ? html`<p class="sch-err" role="alert">${err}</p>` : null}
    <form onSubmit=${submit}>
      ${cut ? null : cmField('Длина стены, см', len, setLen)}
      <div class="sch-two">
        <button type="button" className="btn" aria-pressed=${cut === 'in'} onClick=${() => pick('in')}>Выступ в комнату</button>
        <button type="button" className="btn" aria-pressed=${cut === 'out'} onClick=${() => pick('out')}>Ниша в стене</button>
      </div>
      ${cut ? html`${cmField(wall.flat ? 'Отступ от левого угла, см' : 'Отступ от верхнего угла, см', from, setFrom)}
        <div class="sch-two">${cmField('Ширина вдоль стены, см', width, setWidth)}${cmField('Глубина, см', depth, setDepth)}</div>
        ${cut === 'in' ? html`<p class="sub">Выступ от самого угла делает комнату Г-образной.</p>` : null}` : null}
      <button type="submit" className="btn primary block" disabled=${!ok}>${cut ? 'Добавить' : 'Сохранить'}</button>
    </form>
  </${Sheet}>`;
}
function RunSheet({ run, gap, onSave, onClose }) {
  const [water, setWater] = useState(cmText(run.water));
  const [sewer, setSewer] = useState(cmText(run.sewer));
  const [wall, setWall] = useState(cmText(gap));
  const v = { water: cmParse(water, 0, 400), sewer: cmParse(sewer, 0, 400), gap: cmParse(wall, 1, 100) }, ok = Object.keys(v).every(k => v[k] != null);
  return html`<${Sheet} onClose=${onClose} label="Высота труб и стены">
    <h3>Высота труб и стены</h3>
    <form onSubmit=${e => { e.preventDefault(); if (ok) onSave({ run: { water: v.water, sewer: v.sewer }, gap: v.gap }); }}>
      <p class="sub">На какой высоте от пола идут трубы. Нужно, чтобы посчитать подъемы к выводам.</p>
      <div class="sch-two">${cmField('Вода, см', water, setWater)}${cmField('Канализация, см', sewer, setSewer)}</div>
      ${cmField('Толщина стен между комнатами, см', wall, setWall)}
      <button type="submit" className="btn primary block" disabled=${!ok}>Сохранить</button>
    </form>
  </${Sheet}>`;
}
function FixtureSheet({ wall, f, onSave, onDelete, onClose }) {
  const t = FIXTURES[f.type], outs = fixtureOutlets(f).filter(o => o.h != null);
  const [pos, setPos] = useState(cmText((wall.flat ? f.x : f.y) - wall.lo));
  const [w, setW] = useState(cmText(fixtureW(f)));
  const [d, setD] = useState(cmText(fixtureD(f)));
  const [err, setErr] = useState('');
  const [flip, setFlip] = useState(!!f.flip);
  const [hs, setHs] = useState(() => outs.reduce((a, o) => Object.assign(a, { [o.kind]: cmText(o.h) }), {}));
  const p = cmParse(pos, 0, 2000), size = f.type === 'riser' ? {} : { w: cmParse(w, 30, 300), d: cmParse(d, 30, 200) }, heights = {};
  outs.forEach(o => { heights[o.kind] = cmParse(hs[o.kind], 0, 400); });
  const ok = p != null && Object.keys(size).every(q => size[q]) && outs.every(o => heights[o.kind] != null);
  const save = e => { e.preventDefault(); if (ok) setErr(onSave(Object.assign(seatOnWall(wall, Object.assign({}, f, size), wall.flat ? { x: wall.lo + p } : { y: wall.lo + p }, false), size, { flip, h: heights })) || ''); };
  return html`<${Sheet} onClose=${onClose} label=${t.name}>
    <h3>${t.name}</h3>
    ${err ? html`<p class="sch-err" role="alert">${err}</p>` : null}
    <form onSubmit=${save}>
      ${cmField(wall.flat ? 'От левого угла стены до середины, см' : 'От верхнего угла стены до середины, см', pos, setPos)}
      ${f.type === 'riser' ? null : html`<div class="sch-two">${cmField('Ширина вдоль стены, см', w, setW)}${cmField('Глубина, см', d, setD)}</div>`}
      ${outs.length ? html`<div class="field"><span class="lbl">Высота выводов от пола, см</span>
        <div class="sch-two">${outs.map(o => html`<label key=${o.kind} class=${'field sch-h ' + o.kind}><span>${PIPE_KINDS[o.kind].name}</span>
          <input inputMode="decimal" autoComplete="off" value=${hs[o.kind]} onChange=${e => setHs(x => Object.assign({}, x, { [o.kind]: e.target.value }))} /></label>`)}</div></div>` : null}
      ${t.c ? html`<button type="button" className="btn" aria-pressed=${flip} onClick=${() => setFlip(x => !x)}>Слив с другой стороны${flip ? ': да' : ''}</button>` : null}
      <button type="submit" className="btn primary block" disabled=${!ok}>Сохранить</button>
      <button type="button" className="btn danger" onClick=${onDelete}>Убрать со схемы</button>
    </form>
  </${Sheet}>`;
}

// Детали по схеме: из чего вода, что и сколько попадет в список
function PartsSheet({ job, scheme, missing, misfit, onMat, onSave, onClose }) {
  const { parts, extra, bad } = useMemo(() => schemeParts(scheme), [scheme]), next = applySchemeParts(job.items, parts, 0);
  const sent = job.items.some(i => i.sch), same = JSON.stringify(next) === JSON.stringify(job.items);
  const gone = job.items.filter(i => i.sch && !parts.some(p => i.key === p.pid + '|' + p.size));
  const line = (p, note) => html`<li key=${p.pid + p.size}><span>${fullName(p)}${note ? html`<small>${note}</small>` : null}</span><b>${qtyUnit(p.qty, p.unit)}</b></li>`;
  const inList = p => { const i = findItem(next, p.pid, p.size), n = i ? i.qty : 0; return n === p.qty ? '' : 'в списке будет ' + qtyUnit(n, p.unit) + ' вместе с добавленным вручную'; };
  return html`<${Sheet} onClose=${onClose} label="Детали по схеме">
    <h3>Детали по схеме</h3>
    <div class="field"><span class="lbl">Трубы для воды</span><div class="sch-two">${Object.keys(WATER_MATS).map(m => html`<button type="button" key=${m} className="btn" aria-pressed=${(scheme.mat || 'ppr') === m} onClick=${() => onMat(m)}>${WATER_MATS[m].name}</button>`)}</div></div>
    ${misfit ? html`<p class="sch-warn">Стоит не на месте: ${misfit}. Переставьте на схеме, иначе длина труб будет неверной.</p>` : null}
    ${missing.length ? html`<p class="sch-warn">Не подключено: ${missing.length}. На эти выводы трубы и фитинги не посчитаны.</p>` : null}
    ${bad.map(q => html`<p key=${q.kind + q.size} class="sch-warn">${PIPE_KINDS[q.kind].name} ${q.size}: нет такого диаметра у материала «${WATER_MATS[scheme.mat || 'ppr'].name}». Труба не посчитана: выберите на схеме другой размер.</p>`)}
    ${parts.length ? html`<ul class="sch-parts">${parts.map(p => line(p, inList(p)))}</ul>` : html`<p class="sub">Проведите трубы на схеме, и здесь появятся детали.</p>`}
    ${extra.length ? html`<div class="field"><span class="lbl">Нет в каталоге, подберите сами</span><ul class="sch-parts">${extra.map(p => line(p))}</ul></div>` : null}
    ${gone.length ? html`<p class="sub">Уйдет из списка, на схеме этого больше нет: ${gone.map(fullName).join(', ')}.</p>` : null}
    <p class="sub">Углы, тройники и водорозетки посчитаны по чертежу. Сифоны, краны и крепеж добавьте из каталога.</p>
    <button type="button" className="btn primary block sch-stick" disabled=${same} onClick=${() => onSave(parts)}>${!sent ? 'Перенести в список' : same ? 'В списке уже все это' : 'Обновить список'}</button>
  </${Sheet}>`;
}

function SchemeScreen({ job, onChange, onClose, onPicture, onParts }) {
  const s = useMemo(() => migrateScheme(job.scheme) || emptyScheme(), [job.scheme]);
  const empty = !s.rooms.length;
  const box = useRef(null), svg = useRef(null), past = useRef([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState(null); // масштаб и сдвиг после приближения; null — весь план
  const [tool, setTool] = useState('hand'); // hand, rooms или вид трубы
  const [sizes, setSizes] = useState(() => KINDS.reduce((a, k) => Object.assign(a, { [k]: PIPE_KINDS[k].sizes[0] }), {}));
  const [draw, setDraw] = useState(null); // труба, которую ведут: шаги — точки после каждого касания
  const [cur, setCur] = useState(null); // куда встанет точка трубы, пока палец на экране
  const [live, setLive] = useState(null); // схема, пока тянут прибор, стену или комнату: { scheme, hint }
  const [fresh, setFresh] = useState(null); // только что добавленный прибор: его ставят на место касанием или тянут
  const [note, setNote] = useState(''); // почему прибор не встал: видно до следующего касания
  const [win, setWin] = useState(empty ? { type: 'room' } : null);
  const [undoN, setUndoN] = useState(0);
  const refit = useRef(null);
  const touches = useRef(new Map()), press = useRef(null), pinch = useRef(null);

  useEffect(() => {
    // Пока палец на экране, масштаб не меняется, даже если строка с метрами стала выше
    const fit = () => { if (!touches.current.size) setSize({ w: box.current.clientWidth, h: box.current.clientHeight }); };
    refit.current = fit;
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  // «Назад»: сначала закрывается окно, потом сама схема. У каждого свой уровень — своя запись в истории
  const closeWin = () => { setWin(null); if (empty) onClose(); };
  const closers = useRef(null);
  closers.current = { win: closeWin, scheme: onClose };
  useEffect(() => { Platform.setBackHandler(() => closers.current.scheme()); return () => Platform.setBackHandler(null); }, []);
  useEffect(() => { Platform.setBackHandler(win ? () => closers.current.win() : null, 1); }, [!!win]);

  const commit = next => { if (!empty) past.current.push(s); setUndoN(past.current.length); onChange(next); };
  const isPipe = KINDS.includes(tool), inRooms = tool === 'rooms', newF = tool === 'hand' && s.fixtures.find(f => f.id === fresh);
  const pts = draw ? draw.steps[draw.steps.length - 1] : null;
  const last = pts && pts[pts.length - 1];
  const finish = (d = draw) => {
    const list = d && cleanPts(d.steps[d.steps.length - 1]);
    if (list && list.length > 1) commit(Object.assign({}, s, { pipes: s.pipes.concat({ id: uid(), kind: d.kind, size: d.size, pts: list }) }));
    setDraw(null); setCur(null);
  };
  const pickTool = t => { if (draw) finish(); setCur(null); setFresh(null); setNote(''); setTool(x => (x === t ? 'hand' : t)); };
  const undo = () => {
    if (draw) { setDraw(draw.steps.length > 1 ? Object.assign({}, draw, { steps: draw.steps.slice(0, -1) }) : null); return; }
    const prev = past.current.pop();
    setUndoN(past.current.length);
    if (prev) onChange(prev);
  };

  // Масштаб считается по сохраненной схеме: пока стену или комнату тянут, план не прыгает
  const M = 34, MB = 48, b = empty ? { x: 0, y: 0, w: 1700, h: 2400 } : boundsOf(s.rooms);
  const fitK = Math.max(.005, Math.min((size.w - 2 * M) / b.w, (size.h - M - MB) / b.h)); // снизу место под «Не подключено» и «Весь план»
  const { k, ox, oy } = view || { k: fitK, ox: (size.w - b.w * fitK) / 2 - b.x * fitK, oy: M + (size.h - M - MB - b.h * fitK) / 2 - b.y * fitK };
  const X = x => ox + x * k, Y = y => oy + y * k;
  const zoomTo = (from, k2, at0, at1) => {
    const nk = Math.max(fitK * .8, Math.min(Math.max(fitK * 8, .6), k2));
    setView({ k: nk, ox: at1.x - (at0.x - from.ox) / from.k * nk, oy: at1.y - (at0.y - from.oy) / from.k * nk });
  };
  const wheel = useRef(null);
  wheel.current = e => {
    e.preventDefault();
    const r = svg.current.getBoundingClientRect(), p = { x: e.clientX - r.left, y: e.clientY - r.top };
    zoomTo({ k, ox, oy }, k * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)), p, p);
  };
  useEffect(() => { const f = e => wheel.current(e), el = svg.current; el.addEventListener('wheel', f, { passive: false }); return () => el.removeEventListener('wheel', f); }, []);

  const tol = 24 / k; // радиус прилипания — 24 px на экране: чем ближе план, тем точнее
  const px = e => { const r = svg.current.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const mm = p => ({ x: (p.x - ox) / k, y: (p.y - oy) / k });
  const inFixture = (f, p) => {
    const o = fixturePoint(f, 0, 0), u = fixturePoint(f, 1, 0), v = fixturePoint(f, 0, 1), dx = p.x - o.x, dy = p.y - o.y;
    const du = dx * (u.x - o.x) + dy * (u.y - o.y), dv = dx * (v.x - o.x) + dy * (v.y - o.y);
    return Math.abs(du) <= fixtureW(f) / 2 && dv >= 0 && dv <= fixtureD(f);
  };
  const hitPipe = p => s.pipes.map(q => ({ q, d: Math.min.apply(null, segsOf(q.pts).map(g => { const n = nearestOnSeg(p, g); return Math.hypot(n.x - p.x, n.y - p.y); })) }))
    .filter(h => h.d <= 16 / k).sort((a, c) => a.d - c.d)[0];
  const hitWall = p => s.rooms.reduce((a, r) => a.concat(wallsOf(r).map(w => ({ room: r, w, d: wallDist(p, w) }))), []).filter(h => h.d <= 16 / k).sort((a, c) => a.d - c.d)[0];
  const preview = p => snapPoint(s, tool, p, last, tol);
  // Новый прибор сразу встает на свободное место в видимой части плана, а если там тесно — на всем плане
  const addFixture = type => {
    const a = mm({ x: 6, y: 6 }), b = mm({ x: size.w - 6, y: size.h - 6 });
    let at = freePlace(s, type, { x0: a.x, y0: a.y, x1: b.x, y1: b.y });
    if (!at) {
      const all = boundsOf(s.rooms);
      at = freePlace(s, type, { x0: all.x, y0: all.y, x1: all.x + all.w, y1: all.y + all.h });
      if (at) setView(null);
    }
    setWin(null); setTool('hand');
    if (!at) { setNote(FIXTURES[type].name + ': на плане нет свободного места'); setFresh(null); return; }
    const f = Object.assign({ id: uid(), type }, at);
    setNote(''); setFresh(f.id);
    commit(Object.assign({}, s, { fixtures: s.fixtures.concat(f) }));
  };
  // Новая ванна подбирает размер и на новом месте
  const asNew = f => (f.id === fresh ? Object.assign({}, f, { auto: true }) : f);
  const posHint = (rooms, f) => { const w = wallOf(rooms.find(r => r.id === f.room), f); return FIXTURES[f.type].name + ': ' + cmText((w.flat ? f.x : f.y) - w.lo) + ' см от ' + (w.flat ? 'левого' : 'верхнего') + ' угла до середины'; };

  const cancelPress = () => { press.current = null; setCur(null); setLive(null); };
  const onDown = e => {
    if (empty || (e.pointerType === 'mouse' && e.button)) return;
    svg.current.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, px(e));
    // Второй палец: начатое касание отменяется, дальше только масштаб и сдвиг, пока не поднимут оба
    if (touches.current.size === 2) {
      cancelPress();
      const [p, q] = Array.from(touches.current.values());
      pinch.current = { from: { k, ox, oy }, d: Math.max(20, Math.hypot(p.x - q.x, p.y - q.y)), mid: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } };
      return;
    }
    if (pinch.current || touches.current.size > 2) return;
    const at = px(e), p = mm(at), pr = { at, p, from: { k, ox, oy } };
    press.current = pr;
    setNote('');
    if (isPipe) { setCur(preview(p)); return; }
    if (inRooms) {
      const h = hitWall(p);
      pr.wall = h; pr.room = h ? h.room : s.rooms.find(r => inRoom(r, p));
      return;
    }
    const pipe = hitPipe(p);
    pr.f = s.fixtures.slice().reverse().find(q => inFixture(q, p));
    // На приборе труба выбирается, только если попали точно в нее
    pr.pipe = pipe && !newF && (!pr.f || pipe.d <= 8 / k) ? pipe.q : null;
  };
  const onMove = e => {
    if (empty) return;
    const at = px(e), pr = press.current;
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, at);
    if (pinch.current) {
      if (touches.current.size < 2) return;
      const [p, q] = Array.from(touches.current.values()), g = pinch.current;
      zoomTo(g.from, g.from.k * Math.hypot(p.x - q.x, p.y - q.y) / g.d, g.mid, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
      return;
    }
    const p = mm(at);
    if (isPipe) { if (pr || e.pointerType === 'mouse') setCur(preview(p)); return; }
    if (!pr || (!pr.moved && Math.hypot(at.x - pr.at.x, at.y - pr.at.y) < 8)) return;
    pr.moved = true;
    const dx = p.x - pr.p.x, dy = p.y - pr.p.y;
    if (pr.f) {
      // Середина прибора идет за пальцем; now — где он сейчас стоит
      const b = fixtureBox(pr.f), now = live ? live.scheme.fixtures.find(f => f.id === pr.f.id) : pr.f;
      const put = placeFixture(s, asNew(pr.f), { x: (b.x0 + b.x1) / 2 + dx, y: (b.y0 + b.y1) / 2 + dy }, now);
      // Сюда не встанет: место показывает красный контур, прибор ждет на последнем подходящем
      if (put.clash) { setLive(l => ({ scheme: l ? l.scheme : s, ghostF: Object.assign({}, pr.f, put), hint: clashText(pr.f, put.clash) })); return; }
      const next = updateFixture(s, pr.f.id, put);
      setLive({ scheme: next, hint: posHint(next.rooms, next.fixtures.find(f => f.id === pr.f.id)) });
    } else if (pr.wall) {
      const w = pr.wall.w, id = pr.room.id, to = snapWallAt(s, id, w, w.at + (w.flat ? dy : dx), 12 / k, true), next = shiftWall(s, id, w.i, to - w.at);
      if (next) setLive({ scheme: next, hint: 'Стена сдвинута на ' + cmText(Math.abs(to - w.at)) + ' см' });
      else setLive(l => l && Object.assign({}, l, { hint: 'Дальше нельзя: мешает другая стена' }));
    } else if (inRooms && pr.room) {
      const d = snapRoom(s, pr.room.id, dx, dy, 14 / k), next = moveRoom(s, pr.room.id, d.dx, d.dy);
      if (next) setLive({ scheme: next, hint: pr.room.name + ': отпустите, где нужно' });
      // Сюда не встанет: за пальцем идет красный контур, комната ждет на последнем подходящем месте
      else setLive(l => ({ scheme: l ? l.scheme : s, ghost: pr.room.pts.map(q => ({ x: q.x + dx, y: q.y + dy })), hint: 'Здесь мешает другая комната' }));
    } else setView({ k: pr.from.k, ox: pr.from.ox + at.x - pr.at.x, oy: pr.from.oy + at.y - pr.at.y });
  };
  const onUp = e => {
    touches.current.delete(e.pointerId);
    refit.current();
    if (pinch.current) { if (!touches.current.size) pinch.current = null; return; }
    const pr = press.current;
    press.current = null;
    if (empty || !pr) return;
    if (live) { if (live.scheme !== s) { commit(live.scheme); if (pr.f && pr.f.id === fresh) setFresh(null); } setLive(null); return; }
    if (pr.moved) return;
    if (inRooms) { if (pr.wall) setWin({ type: 'wall', room: pr.room.id, i: pr.wall.w.i }); else if (pr.room) setWin({ type: 'room', id: pr.room.id }); return; }
    if (newF && !pr.f) {
      const at = placeFixture(s, asNew(newF), pr.p);
      if (at.clash) { setNote(clashText(newF, at.clash) + '. Коснитесь другого места'); return; }
      commit(updateFixture(s, newF.id, at)); setFresh(null);
      return;
    }
    if (!isPipe) { if (pr.pipe) setWin({ type: 'pipe', id: pr.pipe.id }); else if (pr.f) setWin({ type: 'fixture', id: pr.f.id }); return; }
    const c = preview(mm(px(e)));
    setCur(null);
    const q = { x: c.x, y: c.y };
    if (!draw) { setDraw({ kind: tool, size: sizes[tool], steps: [[q]] }); return; }
    if (q.x === last.x && q.y === last.y) return;
    const next = Object.assign({}, draw, { steps: draw.steps.concat([pts.concat(routePipe(s.rooms, last, q))]) });
    // Дошли до вывода или до другой трубы — труба готова
    if (c.on !== 'free') finish(next); else setDraw(next);
  };
  const onCancel = e => { touches.current.delete(e.pointerId); refit.current(); if (!touches.current.size) pinch.current = null; cancelPress(); };
  // Окно открывается по отрыву пальца. Без preventDefault телефон следом пришлет клик в то же место — уже по окну
  const noClick = e => { if (e.cancelable) e.preventDefault(); };

  const v = live ? live.scheme : s;
  const totals = useMemo(() => schemeTotals(v), [v]);
  // Комнату уменьшили или прибор вырос — прибор подсвечивается, пока его не переставят
  const misfit = useMemo(() => v.fixtures.filter(f => fixtureClash(v, f)), [v]), misfitText = misfit.map(f => FIXTURES[f.type].name.toLowerCase()).join(', ');
  // Вывод закрашен, если к нему подошла труба (у стояка — если от него хоть одна идет)
  const joined = o => (o.h != null ? !totals.missing.some(m => m.f === o.f && m.kind === o.kind) : v.pipes.some(p => p.kind === o.kind && p.pts.some(q => q.x === o.x && q.y === o.y)));
  const route = cur && isPipe && last ? [last].concat(routePipe(s.rooms, last, cur)) : null;
  const of = (type, list) => (win && win.type === type ? list.find(q => q.id === win.id) : null);
  const sel = of('pipe', s.pipes), selF = of('fixture', s.fixtures), selRoom = of('room', s.rooms);
  const wallRoom = win && win.type === 'wall' ? s.rooms.find(r => r.id === win.room) : null, selWall = wallRoom && wallsOf(wallRoom)[win.i];
  const path = list => list.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join('');
  const labels = list => segsOf(list).filter(g => segLen(g) * k > 34).map((g, i) => html`<text key=${i} class="sch-len" x=${X((g[0].x + g[1].x) / 2)} y=${Y((g[0].y + g[1].y) / 2) + (g[0].y === g[1].y ? 18 : 4)}>${mText(segLen(g))}</text>`);
  const hint = empty ? '' : live ? live.hint
    : note ? note
    : newF ? newF.type === 'riser' ? 'Стояк: перетащите в свой угол или коснитесь нужной стены' : FIXTURES[newF.type].name + ': перетащите на место или коснитесь нужной стены'
    : route ? 'Участок ' + mText(pipeLen(route)) + (cur.on === 'outlet' ? ', до вывода' : cur.on === 'pipe' ? ', врезка в трубу' : '')
    : cur ? { outlet: 'Начало от вывода', pipe: 'Начало от трубы: врезка', free: 'Начало с этого места' }[cur.on]
    : draw ? 'Теперь поворот или конец трубы. Закончить на свободном месте - «Готово»'
    : isPipe ? 'Коснитесь места, откуда идет труба: стояк, вывод прибора или другая труба'
    : inRooms ? 'Нажмите на стену или комнату, чтобы изменить. Их можно и тянуть'
    : misfit.length ? 'Не помещается: ' + misfitText + '. Перетащите или нажмите, чтобы изменить размер'
    : !s.fixtures.length ? 'Сначала поставьте стояк и приборы, потом проведите трубы'
    : 'Нажмите на прибор или трубу, чтобы изменить. Двумя пальцами - приблизить';
  const drawFixture = (f, ghost) => html`<g key=${f.id || 'ghost'} class=${'sch-f' + (ghost ? ' ghost' : '') + ((ghost ? f.clash : misfit.includes(f)) ? ' bad' : '') + (!ghost && newF && f.id === fresh ? ' fresh' : '')} transform=${`translate(${ox} ${oy}) scale(${k}) matrix(${fixtureMatrix(f).join(' ')})`}>
    ${fixtureShapes(f).map((q, i) => (q[0] === 'r' ? html`<rect key=${i} class=${i ? '' : 'body'} x=${q[1]} y=${q[2]} width=${q[3]} height=${q[4]} rx=${q[5]}/>` : html`<ellipse key=${i} cx=${q[1]} cy=${q[2]} rx=${q[3]} ry=${q[4]}/>`))}</g>`;
  const place = (p, cls, text, key) => html`<text key=${key} class=${cls} x=${X(p.x)} y=${Y(p.y) + 4}>${text}</text>`;
  const addName = ROOM_NAMES.find(n => !s.rooms.some(r => r.name === n)) || 'Комната';
  const picture = async () => { if (draw) finish(); onPicture(await schemePicture(job, s)); };
  return html`<div class="scheme" role="dialog" aria-label="Схема разводки">
    <header class="sch-top">
      <button type="button" className="help-btn" aria-label="Закрыть схему" onClick=${onClose}>‹</button>
      <div class="sch-title"><b>Схема разводки</b><span>${job.name}</span></div>
      <button type="button" className="btn sch-send" disabled=${empty} onClick=${picture}>Отправить</button>
    </header>
    <p class=${'sch-hint' + (cur || live || (newF && !note) ? ' live' : '') + ((live && (live.ghost || live.ghostF)) || (!cur && !live && (note || (misfit.length && !newF))) ? ' warn' : '')} aria-live="polite">${hint}</p>
    <div class="sch-box" ref=${box}>
      <svg ref=${svg} width=${size.w} height=${size.h} onPointerDown=${onDown} onPointerMove=${onMove} onPointerUp=${onUp} onPointerCancel=${onCancel} onTouchEnd=${noClick} onPointerLeave=${() => { if (!press.current) setCur(null); }}>
        ${!empty && size.w ? html`
          ${v.rooms.map(r => html`<path key=${r.id} class=${'sch-walls' + (selRoom === r ? ' sel' : '')} d=${path(r.pts) + 'Z'}/>`)}
          ${selWall ? html`<path class="sch-wall-sel" d=${path([selWall.a, selWall.b])}/>` : null}
          ${v.fixtures.map(f => drawFixture(f))}
          <g class=${inRooms ? 'sch-faint' : ''}>
          ${v.pipes.map(p => html`<path key=${p.id} class=${'sch-p ' + p.kind + (p.size === 'Ø110' ? ' wide' : '') + (sel === p ? ' sel' : '') + (isPipe && tool !== p.kind ? ' dim' : '')} d=${path(p.pts)}/>`)}
          ${v.pipes.map(p => bypassMarks(p).map((m, i) => html`<g key=${p.id + i} class=${'sch-by ' + p.kind + (isPipe && tool !== p.kind ? ' dim' : '')} transform=${`translate(${X(m.x)} ${Y(m.y)}) rotate(${m.flat ? 0 : 90})`}><path class="gap" d="M-7 0H7"/><path d="M-7 0A7 7 0 0 1 7 0"/></g>`))}
          ${schemeOutlets(v).map(o => html`<circle key=${o.f + o.kind} class=${'sch-o ' + o.kind + (joined(o) ? ' on' : '') + (isPipe && tool !== o.kind ? ' dim' : '')} cx=${X(o.x)} cy=${Y(o.y)} r=${isPipe && tool === o.kind ? 8 : 4.5}/>`)}
          </g>
          ${v.rooms.map(r => (v.rooms.length > 1 || inRooms ? place(roomCenter(r, v), 'sch-room-name', r.name, r.id) : null))}
          ${v.fixtures.filter(f => fixtureW(f) * k > 30).map(f => place(namePoint(f), 'sch-name', FIXTURES[f.type].name, f.id))}
          ${inRooms || (v.rooms.length === 1 && isRect(v.rooms[0])) ? v.rooms.map(r => wallsOf(r).filter(w => w.len * k > 24 && (inRooms || w.side === 'top' || w.side === 'left')).map(w => place(wallLabel(v.rooms, w, 17 / k), 'sch-dim', cmText(w.len), r.id + w.i))) : null}
          ${live && live.ghostF ? drawFixture(live.ghostF, true) : null}
          ${live && live.ghost ? html`<path class="sch-ghost" d=${path(live.ghost) + 'Z'}/>` : null}
          ${sel ? labels(sel.pts) : null}
          ${pts ? html`<path class=${'sch-p now ' + draw.kind} d=${path(pts)}/>${pts.map((p, i) => html`<circle key=${i} class=${'sch-o on ' + draw.kind} cx=${X(p.x)} cy=${Y(p.y)} r="5"/>`)}${labels(pts)}` : null}
          ${route ? html`<path class=${'sch-p next ' + tool} d=${path(route)}/>` : null}
          ${cur ? html`<path class="sch-cross" d=${`M0 ${Y(cur.y)}H${size.w}M${X(cur.x)} 0V${size.h}`}/><circle class=${'sch-aim ' + tool + (cur.on !== 'free' ? ' hit' : '')} cx=${X(cur.x)} cy=${Y(cur.y)} r="13"/>` : null}
` : null}
      </svg>
      ${view && !empty ? html`<button type="button" className="btn sch-fit" onClick=${() => setView(null)}>Весь план</button>` : null}
      ${!empty && totals.missing.length ? html`<button type="button" className="sch-missing" onClick=${() => setWin({ type: 'totals' })}>Не подключено: ${totals.missing.length}</button>` : null}
    </div>
    ${empty ? null : html`<div class="sch-bottom">
      <div class="sch-sumrow"><button type="button" className="sch-sum" onClick=${() => setWin({ type: 'totals' })}>
        ${totals.rows.length ? totals.rows.map(r => html`<span key=${r.kind + r.size} class=${r.kind}>${r.size} <b>${fmtQty(metersWithReserve(r.mm))} м</b></span>`) : html`<span>Труб пока нет</span>`}
      </button><button type="button" className="btn sch-tolist" disabled=${!totals.rows.length && !job.items.some(i => i.sch)} onClick=${() => { if (draw) finish(); setWin({ type: 'parts' }); }}>В список</button></div>
      ${isPipe ? html`<div class="sch-row sizes">${PIPE_KINDS[tool].sizes.map(z => html`<button type="button" key=${z} className="size" aria-pressed=${sizes[tool] === z}
        onClick=${() => { setSizes(x => Object.assign({}, x, { [tool]: z })); if (draw) setDraw(Object.assign({}, draw, { size: z })); }}>${z}</button>`)}</div>` : null}
      ${inRooms ? html`<div class="sch-row">
        <button type="button" className="btn" onClick=${() => setWin({ type: 'room' })}>+ Комната</button>
        <button type="button" className="btn" onClick=${() => setWin({ type: 'run' })}>Высота труб и стены</button></div>`
      : html`<div class="sch-row">${KINDS.map(q => html`<button type="button" key=${q} className=${'btn sch-kind ' + q} aria-pressed=${tool === q} onClick=${() => pickTool(q)}>${PIPE_KINDS[q].name}</button>`)}</div>`}
      <div class="sch-row">
        <button type="button" className="btn" aria-pressed=${inRooms} onClick=${() => pickTool('rooms')}>Комнаты</button>
        <button type="button" className="btn" onClick=${() => { if (draw) finish(); setTool('hand'); setWin({ type: 'add' }); }}>+ Прибор</button>
        <button type="button" className="btn" disabled=${!draw && !undoN} onClick=${undo}>Отменить</button>
        <button type="button" className="btn primary" disabled=${!isPipe && !inRooms && !newF} onClick=${() => { finish(); setTool('hand'); setFresh(null); setNote(''); }}>Готово</button>
      </div>
    </div>`}

    ${win && win.type === 'room' && (!win.id || selRoom) ? html`<${RoomSheet} key=${win.id || 'new'} room=${selRoom} name0=${addName} onClose=${closeWin}
      onSave=${q => {
        if (!selRoom) { commit(addRoom(s, uid(), q.name, q.w, q.h)); setView(null); if (!empty) setTool('rooms'); setWin(null); return ''; }
        let next = Object.assign({}, s, { rooms: s.rooms.map(r => (r === selRoom ? Object.assign({}, r, { name: q.name }) : r)) });
        if (isRect(selRoom)) next = resizeWall(next, selRoom.id, 0, q.w) || null;
        if (next && isRect(selRoom)) next = resizeWall(next, selRoom.id, 1, q.h);
        if (!next) return 'Не помещается: мешает соседняя комната. Сначала отодвиньте ее';
        commit(next); setWin(null); return ''; }}
      onDelete=${selRoom && s.rooms.length > 1 ? () => { commit(removeRoom(s, selRoom.id)); setView(null); setWin(null); } : null} />` : null}
    ${selWall ? html`<${WallSheet} scheme=${s} room=${wallRoom} wall=${selWall} onClose=${closeWin} onSave=${next => { commit(next); setWin(null); }} />` : null}
    ${win && win.type === 'run' ? html`<${RunSheet} run=${s.run} gap=${s.gap} onClose=${closeWin} onSave=${q => { commit(Object.assign({}, s, q)); setWin(null); }} />` : null}
    ${win && win.type === 'add' ? html`<${Sheet} onClose=${closeWin} label="Что поставить">
      <h3>Что поставить</h3>
      <div class="sch-add">${Object.keys(FIXTURES).map(t => html`<button type="button" key=${t} className="btn" onClick=${() => addFixture(t)}>${FIXTURES[t].name}</button>`)}</div>
    </${Sheet}>` : null}
    ${selF ? html`<${FixtureSheet} key=${selF.id} f=${selF} wall=${wallOf(s.rooms.find(r => r.id === selF.room), selF)} onClose=${closeWin}
      onSave=${patch => {
        const c = fixtureClash(s, Object.assign({}, selF, patch));
        if (c) return clashText(selF, c) + '. Измените размер или расстояние';
        commit(updateFixture(s, selF.id, patch)); setWin(null); return ''; }}
      onDelete=${() => { commit(Object.assign({}, s, { fixtures: s.fixtures.filter(f => f.id !== selF.id) })); setWin(null); }} />` : null}
    ${sel ? html`<${Sheet} onClose=${closeWin} label="Труба">
      <h3>${PIPE_KINDS[sel.kind].name}, ${sel.size}</h3>
      <p class="sub">По плану ${mText(pipeLen(sel.pts))}, без подъемов к выводам</p>
      <div class="sizes">${PIPE_KINDS[sel.kind].sizes.map(z => html`<button type="button" key=${z} className="size" aria-pressed=${sel.size === z}
        onClick=${() => { if (z !== sel.size) commit(Object.assign({}, s, { pipes: s.pipes.map(p => (p === sel ? Object.assign({}, p, { size: z }) : p)) })); }}>${z}</button>`)}</div>
      <div class="field"><span class="lbl">Обходы препятствий</span>
        <div class="sch-count">${[-1, 1].map(n => html`<button type="button" key=${n} className="btn" aria-label=${n < 0 ? 'Меньше обходов' : 'Больше обходов'} disabled=${(sel.by || 0) + n < 0 || (sel.by || 0) + n > 20}
          onClick=${() => commit(Object.assign({}, s, { pipes: s.pipes.map(p => (p === sel ? Object.assign({}, p, { by: (p.by || 0) + n }) : p)) }))}>${n < 0 ? '−' : '+'}</button>`)}<b aria-live="polite">${sel.by || 0}</b></div>
        <p class="sub">Лестница, старая труба, выступ. За каждый обход в список добавятся 2 угла по 45°.</p></div>
      <button type="button" className="btn danger" onClick=${() => { commit(Object.assign({}, s, { pipes: s.pipes.filter(p => p !== sel) })); setWin(null); }}>Убрать трубу</button>
    </${Sheet}>` : null}
    ${win && win.type === 'parts' ? html`<${PartsSheet} job=${job} scheme=${s} missing=${totals.missing} misfit=${misfitText} onClose=${closeWin}
      onMat=${mat => onChange(Object.assign({}, s, { mat }))} onSave=${parts => { onParts(parts); setWin(null); }} />` : null}
    ${win && win.type === 'totals' ? html`<${Sheet} onClose=${closeWin} label="Сколько трубы">
      <h3>Сколько трубы</h3>
      ${totals.rows.length ? html`<table class="sch-table"><thead><tr><th>Труба</th><th>По схеме</th><th>С запасом ${SCHEME_RESERVE}%</th></tr></thead>
        <tbody>${totals.rows.map(r => html`<tr key=${r.kind + r.size}><td>${PIPE_KINDS[r.kind].name} ${r.size}</td><td>${mText(r.mm)}</td><td><b>${fmtQty(metersWithReserve(r.mm))} м</b></td></tr>`)}</tbody></table>
        <p class="sub">Подъемы к выводам посчитаны. Где трубы идут вместе, считается одна, как при разводке тройниками.</p>` : html`<p class="sub">Проведите трубы, и здесь появится метраж.</p>`}
      ${totals.missing.length ? html`<div class="field"><span class="lbl">Не подключено</span><ul class="sch-miss">${totals.missing.map(o => html`<li key=${o.f + o.kind}>${FIXTURES[o.type].name}: ${PIPE_KINDS[o.kind].name.toLowerCase()}</li>`)}</ul></div>` : null}
    </${Sheet}>` : null}
  </div>`;
}

/* ---------- Хранение на устройстве ---------- */
const JOBS_KEY = 'santeh.jobs.v1';
function loadJobs() {
  try {
    const list = JSON.parse(lsGet(JOBS_KEY) || 'null');
    if (Array.isArray(list)) return list.map(normalizeJob);
  } catch (e) { /* повреждённые данные — начнём с примера */ }
  return null;
}
const exampleJob = () => SantehCore.exampleJob(Date.now());
const safeName = s => s.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 120);
// Свой прайс работ. Нет сохранённого — стартовый список типовых работ без цен
const WORKS_KEY = 'santeh.works.v1';
function loadWorks() {
  try {
    const list = JSON.parse(lsGet(WORKS_KEY) || 'null');
    if (Array.isArray(list)) return list;
  } catch (e) { /* повреждённые данные — начнём со стартового списка */ }
  return DEFAULT_WORKS.map(x => Object.assign({}, x));
}

/* ---------- Поздравление с днем рождения: салют и конфетти поверх приложения ---------- */
const BDAY_MS = 10000; // сколько длится поздравление (затухание — в styles.css)
const BDAY_COLORS = ['#ff5a5f', '#ffb400', '#ffe066', '#4cd964', '#2ec5ff', '#b36bff', '#ff7ac6'];
const BDAY_GOLD = ['#ffd24a', '#ffb400', '#ff8a00', '#fff3c4', '#ff4fa3'];
// Залпы ракет: [мс от начала, сколько ракет]; последний — финальный
const BDAY_VOLLEYS = [[200, 2], [900, 1], [1500, 3], [2300, 2], [2900, 1], [3500, 3], [4300, 2], [5000, 3], [5800, 2], [6500, 5]];
// Мощные взрывы со вспышкой, ударной волной и тряской, мс от начала; первый — когда встает надпись
const BDAY_MEGA = [800, 4200, 5600, 6900];
// Хоровод из сантехдеталей. Каждая рисуется в квадрате 64×64
const PART_BRASS = '#e3ac45', PART_BRASS_D = '#b07d22', PART_CHROME = '#cfd8de', PART_CHROME_D = '#7f8f99', PART_WHITE = '#f3f5f7', PART_LINE = '#5d6d77';
const partBox = (g, x, y, w, h, r) => {
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
};
const paint = (g, fill, stroke = PART_LINE) => { g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.stroke(); };
// Труба-линия с обводкой: сначала темная толще, поверх светлая
const pipe = (g, w, color, edge = PART_LINE) => { g.lineWidth = w + 3; g.strokeStyle = edge; g.stroke(); g.lineWidth = w; g.strokeStyle = color; g.stroke(); g.lineWidth = 2; };
const BDAY_PARTS = [
  // Кран шаровой с красной ручкой-бабочкой
  g => {
    partBox(g, 8, 30, 48, 16, 4); paint(g, PART_BRASS);
    partBox(g, 4, 28, 9, 20, 2); paint(g, PART_BRASS_D); partBox(g, 51, 28, 9, 20, 2); paint(g, PART_BRASS_D);
    partBox(g, 27, 20, 10, 12, 2); paint(g, PART_BRASS_D);
    g.beginPath(); g.ellipse(21, 16, 11, 6, -.15, 0, 7); paint(g, '#e53935', '#9b1c1a');
    g.beginPath(); g.ellipse(43, 16, 11, 6, .15, 0, 7); paint(g, '#e53935', '#9b1c1a');
    g.beginPath(); g.arc(32, 17, 4, 0, 7); paint(g, '#9b1c1a');
  },
  // Смеситель для кухни с высоким изливом
  g => {
    g.beginPath(); g.moveTo(30, 34); g.bezierCurveTo(30, 4, 56, 2, 56, 22); pipe(g, 6, PART_CHROME);
    partBox(g, 24, 30, 14, 24, 4); paint(g, PART_CHROME);
    partBox(g, 16, 52, 30, 7, 3); paint(g, PART_CHROME_D);
    g.beginPath(); g.moveTo(38, 34); g.lineTo(50, 28); pipe(g, 3, PART_CHROME);
    g.beginPath(); g.arc(56, 30, 3, 0, 7); g.fillStyle = '#4fb2d8'; g.fill();
  },
  // Полотенцесушитель-«лесенка»
  g => {
    for (const y of [14, 24, 34, 44, 54]) { g.beginPath(); g.moveTo(16, y); g.lineTo(48, y); pipe(g, 4, PART_CHROME); }
    for (const x of [16, 48]) { g.beginPath(); g.moveTo(x, 6); g.lineTo(x, 58); pipe(g, 6, PART_CHROME); }
  },
  // Раковина со смесителем
  g => {
    g.beginPath(); g.moveTo(6, 30); g.lineTo(58, 30); g.quadraticCurveTo(56, 54, 32, 54); g.quadraticCurveTo(8, 54, 6, 30); paint(g, PART_WHITE, '#8a9aa4');
    partBox(g, 4, 26, 56, 7, 3); paint(g, PART_WHITE, '#8a9aa4');
    partBox(g, 29, 14, 6, 12, 2); paint(g, PART_CHROME);
    g.beginPath(); g.moveTo(32, 16); g.lineTo(42, 16); pipe(g, 3, PART_CHROME);
  },
  // Сифон: изогнутое колено с гайками
  g => {
    g.beginPath(); g.moveTo(18, 6); g.lineTo(18, 38); g.arc(32, 38, 14, Math.PI, 0, true); g.lineTo(46, 28); g.lineTo(58, 28); pipe(g, 9, PART_WHITE, '#7d8d97');
    partBox(g, 11, 18, 14, 7, 2); paint(g, PART_CHROME); partBox(g, 48, 21, 7, 14, 2); paint(g, PART_CHROME);
  },
  // Тройник
  g => {
    partBox(g, 24, 30, 16, 28, 3); paint(g, PART_BRASS);
    partBox(g, 6, 18, 52, 16, 3); paint(g, PART_BRASS);
    partBox(g, 4, 16, 8, 20, 2); paint(g, PART_BRASS_D); partBox(g, 52, 16, 8, 20, 2); paint(g, PART_BRASS_D); partBox(g, 22, 52, 20, 8, 2); paint(g, PART_BRASS_D);
  },
  // Угольник 90°
  g => {
    g.beginPath(); g.moveTo(12, 8); g.lineTo(28, 8); g.lineTo(28, 30); g.lineTo(56, 30); g.lineTo(56, 46); g.lineTo(12, 46); g.closePath(); paint(g, PART_BRASS);
    partBox(g, 10, 5, 20, 8, 2); paint(g, PART_BRASS_D); partBox(g, 52, 28, 8, 20, 2); paint(g, PART_BRASS_D);
  },
  // Сгон-американка: резьба по краям, шестигранная гайка посередине
  g => {
    partBox(g, 4, 25, 18, 14, 2); paint(g, PART_BRASS); partBox(g, 42, 25, 18, 14, 2); paint(g, PART_BRASS);
    g.strokeStyle = PART_BRASS_D;
    for (let x = 7; x < 21; x += 4) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x + 2, 38); g.stroke(); }
    g.beginPath();
    for (let i = 0; i < 6; i++) g.lineTo(32 + 15 * Math.cos(i * Math.PI / 3), 32 + 15 * Math.sin(i * Math.PI / 3));
    g.closePath(); paint(g, PART_BRASS_D);
    g.beginPath(); g.arc(32, 32, 6, 0, 7); paint(g, PART_BRASS);
  },
  // Разводной ключ, наискосок
  g => {
    g.save(); g.translate(32, 32); g.rotate(-Math.PI / 4);
    partBox(g, -5, -4, 10, 34, 5); paint(g, PART_CHROME);
    g.beginPath(); g.arc(0, 24, 2.5, 0, 7); g.fillStyle = PART_LINE; g.fill();
    partBox(g, -12, -24, 24, 22, 5); paint(g, PART_CHROME);
    // Зев: вырезаем прорезь и обводим ее края
    g.globalCompositeOperation = 'destination-out'; partBox(g, -4.5, -27, 9, 14, 1); g.fill(); g.globalCompositeOperation = 'source-over';
    g.beginPath(); g.moveTo(-4.5, -24); g.lineTo(-4.5, -13); g.lineTo(4.5, -13); g.lineTo(4.5, -24); g.strokeStyle = PART_LINE; g.stroke();
    partBox(g, -7, -9, 14, 5, 2); paint(g, PART_BRASS);
    g.restore();
  },
  // Счетчик воды: синий корпус с циферблатом на трубе
  g => {
    partBox(g, 3, 38, 58, 10, 3); paint(g, PART_BRASS);
    partBox(g, 1, 36, 7, 14, 2); paint(g, PART_BRASS_D); partBox(g, 56, 36, 7, 14, 2); paint(g, PART_BRASS_D);
    g.beginPath(); g.arc(32, 30, 18, 0, 7); paint(g, '#2e7dd7', '#174f8f');
    g.beginPath(); g.arc(32, 30, 12, 0, 7); paint(g, PART_WHITE, '#174f8f');
    partBox(g, 25, 23, 14, 5, 1); g.fillStyle = '#13222c'; g.fill();
    g.beginPath(); g.moveTo(32, 32); g.lineTo(39, 36); g.strokeStyle = '#e53935'; g.stroke();
  },
];
// Для проверки в любой день — адрес с ?salut
const showBirthday = () => isBirthday(new Date()) || /[?&]salut(=|&|$)/.test(location.search);
function Birthday({ onDone }) {
  const ref = useRef(null), stageRef = useRef(null);
  useEffect(() => {
    const done = setTimeout(onDone, BDAY_MS);
    // «Уменьшить движение» — только надпись, без салюта
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => clearTimeout(done);
    const cv = ref.current, ctx = cv.getContext('2d');
    // Четкость не выше двойной: на больших экранах иначе тяжело недорогим телефонам
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w, h, k;
    const fit = () => { w = innerWidth; h = innerHeight; k = Math.min(w, h) / 400; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    fit();
    addEventListener('resize', fit);
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = a => a[Math.floor(Math.random() * a.length)];
    // Детали хоровода рисуются один раз в маленькие холсты, в кадре их только переносят
    const S = 52 * k, sprites = BDAY_PARTS.map(draw => {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = Math.ceil(S * dpr);
      g.scale(c.width / 64, c.width / 64); g.lineWidth = 2; g.lineJoin = 'round'; g.lineCap = 'round';
      draw(g);
      return c;
    });
    const rockets = [], sparks = [], confetti = [], flashes = [], rings = [];
    const addConfetti = y => confetti.push({ x: rnd(0, w), y, vx: rnd(-.03, .03) * k, vy: rnd(.08, .16) * k,
      a: rnd(0, 6.3), va: rnd(-.006, .006), flip: rnd(0, 6.3), vf: rnd(.004, .012), sw: rnd(0, 6.3),
      cw: rnd(6, 10), ch: rnd(3, 6), c: pick(BDAY_COLORS) });
    for (let i = 0; i < 60; i++) addConfetti(rnd(-h * .4, -10));
    // big — размер взрыва: 1 обычный, 2 мощный (вдвое больше искр и шире разлет)
    const explode = (r, big = 1) => {
      const n = Math.round(80 * big), c2 = pick(BDAY_COLORS);
      for (let i = 0; i < n; i++) {
        const ang = i / n * Math.PI * 2 + rnd(-.05, .05), sp = rnd(.13, .4) * k * big;
        sparks.push({ x: r.x, y: r.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: rnd(1300, 2000) * (big > 1.5 ? 1.15 : 1), age: 0, c: Math.random() < .3 ? c2 : r.c });
      }
    };
    const t0 = performance.now();
    let last = t0, next = 0, toConfetti = 0, raf = 0, nextPop = 300, nextMega = 0, shake = 0;
    const frame = now => {
      const dt = Math.min(now - last, 50), t = now - t0;
      last = now;
      // Ракеты одного залпа — по разным частям экрана и с небольшим разбросом по времени
      while (next < BDAY_VOLLEYS.length && t >= BDAY_VOLLEYS[next][0]) {
        const cnt = BDAY_VOLLEYS[next][1];
        for (let j = 0; j < cnt; j++) rockets.push({ x: (.1 + .8 * (j + rnd(.15, .85)) / cnt) * w, y: h, y0: h, ty: rnd(.1, .45) * h, t: -rnd(0, 180), c: pick(BDAY_COLORS) });
        next++;
      }
      // Взрывы повсюду: без ракет, в случайных местах экрана
      while (t >= nextPop && nextPop < 7200) {
        explode({ x: rnd(.08, .92) * w, y: rnd(.06, .65) * h, c: pick(BDAY_COLORS) }, rnd(.8, 1.2));
        nextPop += rnd(200, 360);
      }
      while (nextMega < BDAY_MEGA.length && t >= BDAY_MEGA[nextMega]) {
        const x = rnd(.3, .7) * w, y = rnd(.25, .55) * h;
        explode({ x, y, c: pick(BDAY_GOLD) }, 2);
        flashes.push({ x, y, age: 0 }); rings.push({ x, y, age: 0 });
        shake = 16 * k; nextMega++;
      }
      if (t < 7000) for (toConfetti += dt / 45; toConfetti >= 1; toConfetti--) addConfetti(-10);
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round';
      // Вспышка мощного взрыва: светлеет весь экран, в центре взрыва — яркий шар
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.age += dt;
        if (f.age > 400) { flashes.splice(i, 1); continue; }
        const q = 1 - f.age / 400, R2 = 300 * k, gf = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, R2);
        gf.addColorStop(0, 'rgba(255, 250, 230, 1)'); gf.addColorStop(.4, 'rgba(255, 200, 90, .5)'); gf.addColorStop(1, 'rgba(255, 160, 40, 0)');
        ctx.globalAlpha = .3 * q; ctx.fillStyle = '#fff8e6'; ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = q; ctx.fillStyle = gf; ctx.fillRect(f.x - R2, f.y - R2, R2 * 2, R2 * 2);
      }
      // Ударная волна — расходящееся кольцо
      ctx.strokeStyle = '#fff3c4';
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.age += dt;
        if (r.age > 800) { rings.splice(i, 1); continue; }
        const p = r.age / 800;
        ctx.globalAlpha = 1 - p; ctx.lineWidth = 8 * (1 - p) + 1;
        ctx.beginPath(); ctx.arc(r.x, r.y, 360 * k * (1 - (1 - p) * (1 - p)), 0, Math.PI * 2); ctx.stroke();
      }
      // Тряска: салют и надпись дрожат и успокаиваются, затемнение остается на месте
      shake *= Math.pow(.88, dt / 16);
      stageRef.current.style.transform = shake > .5 ? `translate(${rnd(-shake, shake)}px, ${rnd(-shake, shake)}px)` : '';
      // Ракета взлетает снизу с замедлением и взрывается в верхней части экрана
      ctx.globalAlpha = 1; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2.5;
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.t += dt;
        const p = Math.min(Math.max(r.t, 0) / 750, 1);
        r.y = r.y0 + (r.ty - r.y0) * (1 - (1 - p) * (1 - p));
        ctx.beginPath(); ctx.moveTo(r.x, r.y + 18 * (1 - p)); ctx.lineTo(r.x, r.y); ctx.stroke();
        if (p >= 1) { explode(r); rockets.splice(i, 1); }
      }
      // Искры: разлетаются, тормозят, падают и гаснут
      const drag = Math.pow(.985, dt / 16), g = .00016 * k;
      ctx.lineWidth = 2;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.age += dt;
        if (s.age >= s.life) { sparks.splice(i, 1); continue; }
        s.vx *= drag; s.vy = s.vy * drag + g * dt;
        s.x += s.vx * dt; s.y += s.vy * dt;
        ctx.globalAlpha = 1 - s.age / s.life; ctx.strokeStyle = s.c;
        // Луч тянется за искрой: чем быстрее летит, тем длиннее
        ctx.beginPath(); ctx.moveTo(s.x - s.vx * 80, s.y - s.vy * 80); ctx.lineTo(s.x, s.y); ctx.stroke();
      }
      // Конфетти: падают, покачиваются и переворачиваются
      ctx.globalAlpha = 1;
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.sw += dt * .003; c.a += c.va * dt; c.flip += c.vf * dt;
        c.x += (c.vx + Math.sin(c.sw) * .03 * k) * dt; c.y += c.vy * dt;
        if (c.y > h + 20) { confetti.splice(i, 1); continue; }
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.scale(1, Math.cos(c.flip));
        ctx.fillStyle = c.c; ctx.fillRect(-c.cw / 2, -c.ch / 2, c.cw, c.ch); ctx.restore();
      }
      // Хоровод: детали идут по овалу во весь экран (оборот за 8 сек), подпрыгивают и покачиваются
      const rx = w / 2 - S * .6, ry = h / 2 - S * .65, turn = t / 8000 * Math.PI * 2;
      ctx.globalAlpha = Math.min(1, Math.max(0, (t - 300) / 600));
      sprites.forEach((sp, i) => {
        const a = turn + i / sprites.length * Math.PI * 2;
        const x = w / 2 + rx * Math.cos(a), y = h / 2 + ry * Math.sin(a) - Math.abs(Math.sin(t * .009 + i * 1.7)) * 8 * k;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * .006 + i) * .22);
        ctx.drawImage(sp, -S / 2, -S / 2, S, S); ctx.restore();
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { clearTimeout(done); cancelAnimationFrame(raf); removeEventListener('resize', fit); };
  }, []);
  // Тап в любом месте закрывает поздравление
  return html`<div class="bday" role="dialog" aria-label="Поздравление" onClick=${onDone}>
    <div class="bday-stage" ref=${stageRef}>
      <div class="bday-rays" aria-hidden="true"></div>
      <canvas ref=${ref} aria-hidden="true"></canvas>
      <p class="bday-text">С днем рождения!</p>
    </div>
  </div>`;
}

/* ---------- Приложение ---------- */
function App() {
  const [jobs, setJobs] = useState(() => loadJobs() || [exampleJob()]);
  const [currentId, setCurrentId] = useState(lsGet('santeh.current'));
  const [tab, setTab] = useState(() => { const t = lsGet('santeh.tab'); return t === 'list' || t === 'works' ? t : 'catalog'; });
  // Поздравление — один раз за запуск; при пин-коде появится после ввода пина
  const [bday, setBday] = useState(showBirthday);
  // Смена вкладки с анимацией (View Transitions); без поддержки или при «уменьшить движение» — сразу.
  // tabRef — вкладка, на которую уже переключаемся: состояние обновится только в следующем кадре
  const tabRef = useRef(tab);
  const changeTab = t => {
    if (t === tabRef.current) return;
    tabRef.current = t;
    const go = () => { ReactDOM.flushSync(() => setTab(t)); window.scrollTo(0, 0); };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return go();
    const vt = document.startViewTransition(go);
    vtRef.current = vt;
    // Быстрое повторное нажатие прерывает прошлую анимацию — это не ошибка
    vt.ready.catch(() => {});
    vt.finished.finally(() => { if (vtRef.current === vt) vtRef.current = null; });
  };
  // Пока идет анимация, касания попадают в слой со снимками, а не в кнопки. Поэтому тап сам доводит
  // анимацию до конца, а тап по месту вкладки еще и переключает на нее
  const vtRef = useRef(null);
  const changeTabRef = useRef(changeTab);
  changeTabRef.current = changeTab;
  useEffect(() => {
    const onDown = e => {
      const vt = vtRef.current;
      if (!vt) return;
      const hit = [...document.querySelectorAll('.tabbar .tab')].find(b => {
        const r = b.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      });
      vtRef.current = null; vt.skipTransition();
      if (hit) changeTabRef.current(hit.dataset.tab);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, []);
  const [query, setQuery] = useState('');
  const [workList, setWorkList] = useState(loadWorks);
  const [workQuery, setWorkQuery] = useState('');
  // Пин-код: запись (отпечаток) и «заперто». При запуске — заперто, если пин есть и в этом сеансе его не вводили
  // или приложение было свёрнуто дольше 10 минут. Перезагрузка при обновлении сеанс не обрывает
  const [pinRec, setPinRec] = useState(() => lsJSON(PIN_KEY));
  const [locked, setLocked] = useState(() => pinLockedOnStart({
    hasPin: !!lsJSON(PIN_KEY), unlocked: ss.get('santeh.pin.ok') === '1',
    hiddenAt: Number(ss.get('santeh.pin.hidden')) || null, now: Date.now(),
  }));
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') { ss.set('santeh.pin.hidden', String(Date.now())); return; }
      const hiddenAt = Number(ss.get('santeh.pin.hidden')) || null;
      ss.del('santeh.pin.hidden');
      if (lsJSON(PIN_KEY) && pinLockedOnReturn(hiddenAt, Date.now())) { ss.del('santeh.pin.ok'); setLocked(true); }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const unlock = () => { ss.set('santeh.pin.ok', '1'); ss.del('santeh.pin.hidden'); setLocked(false); };
  function pinDone(mode, rec) {
    lsSet(PIN_KEY, rec ? JSON.stringify(rec) : '');
    if (rec) ss.set('santeh.pin.ok', '1'); // только что ввели — в этом сеансе больше не спрашиваем
    setPinRec(rec); setSheet(null);
    say(mode === 'off' ? 'Пин-код выключен' : mode === 'change' ? 'Пин-код изменен' : 'Пин-код включен');
  }
  const [sheet, setSheet] = useState(null);
  const [schemeOpen, setSchemeOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [canInstall, setCanInstall] = useState(false);
  const toastTimer = useRef(0);
  // Уведомление; с undo — с кнопкой «Вернуть» и держится дольше, пока идёт полоска-таймер
  const say = (text, undo) => {
    setToast({ text, undo, id: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), undo ? UNDO_MS : 2600);
  };

  useEffect(() => {
    const s = JSON.stringify(jobs);
    if (lsGet(JOBS_KEY) === s) return; // уже сохранено (например, пришло из другой вкладки)
    if (!lsSet(JOBS_KEY, s)) say('Не удалось сохранить: память браузера недоступна');
  }, [jobs]);
  // Приложение открыто ещё в одной вкладке: берём её изменения, чтобы не затереть их своими
  useEffect(() => Platform.storage.onExternalChange(JOBS_KEY, () => { const l = loadJobs(); if (l) setJobs(l); }), []);
  useEffect(() => {
    const s = JSON.stringify(workList);
    if (lsGet(WORKS_KEY) === s) return;
    if (!lsSet(WORKS_KEY, s)) say('Не удалось сохранить: память браузера недоступна');
  }, [workList]);
  useEffect(() => Platform.storage.onExternalChange(WORKS_KEY, () => setWorkList(loadWorks())), []);
  useEffect(() => {
    Platform.requestPersistence();
    if (Platform.wasUpdated()) say('Приложение обновлено до новой версии');
    return Platform.onInstallChange(setCanInstall);
  }, []);
  // Кнопка «Назад» закрывает открытое окно, а не приложение
  // Пока открыта схема, «Назад» обрабатывает она сама
  useEffect(() => { if (!schemeOpen) Platform.setBackHandler(sheet ? () => setSheet(null) : null); }, [!!sheet, schemeOpen]);

  const job = jobs.find(j => j.id === currentId) || jobs[0] || null;
  useEffect(() => { if (job) lsSet('santeh.current', job.id); }, [job && job.id]);
  useEffect(() => { lsSet('santeh.tab', tab); window.scrollTo(0, 0); }, [tab]);

  // Изменённый объект поднимается в начало: список объектов идёт от последнего изменённого
  const updateJob = (id, fn) => setJobs(list => bumpJob(list, id, fn, Date.now()));
  function setItem(entry, qty, note) {
    if (!job) return;
    updateJob(job.id, j => Object.assign({}, j, { items: applyItem(j.items, entry, qty, note, Date.now()) }));
  }
  function setWork(entry, qty, note) {
    if (!job) return;
    updateJob(job.id, j => Object.assign({}, j, { works: applyItem(j.works || [], entry, qty, note, Date.now()) }));
  }
  // Прайс работ: новая (id создаём здесь, чтобы сразу открыть её окно) или правка
  function saveWork(id, data) {
    const now = Date.now();
    if (id) { setWorkList(l => l.map(x => (x.id === id ? Object.assign({}, x, data, { updatedAt: now }) : x))); return Object.assign({}, workList.find(x => x.id === id), data); }
    const nw = Object.assign({ id: 'w-' + uid() }, data, { updatedAt: now });
    setWorkList(l => l.concat(nw));
    return nw;
  }
  function deleteWork(id) {
    setWorkList(l => l.filter(x => x.id !== id));
    setSheet(null); say('Удалено из прайса');
  }
  // Отправить текст: «Поделиться» телефона, если есть, иначе в буфер, иначе окно с выделенным текстом
  async function sendText(title, text, copiedMsg, sheetTitle) {
    if (canShareText) { const r = await Platform.shareText(title, text); if (r !== 'unsupported') return; }
    if (await Platform.copyText(text)) say(copiedMsg);
    else setSheet({ type: 'text', text, title: sheetTitle });
  }
  const clientText = () => sendText('Работы — ' + job.name, buildClientText(job, today()), 'Текст для клиента скопирован — вставьте в мессенджер', 'Текст для клиента');
  const sharePriceList = () => sendText('Прайс на работы', buildPriceListText(workList), 'Прайс скопирован — вставьте в мессенджер', 'Прайс на работы');
  function createJob(name, address) {
    const nj = { id: uid(), name, address, items: [], works: [], createdAt: Date.now(), updatedAt: Date.now() };
    setJobs(list => [nj].concat(list));
    setCurrentId(nj.id); setSheet(null); tabRef.current = 'catalog'; setTab('catalog');
    say('Объект создан: ' + name);
  }
  function deleteJob(id) {
    setJobs(list => list.filter(j => j.id !== id));
    setSheet(null); say('Объект удалён');
  }

  async function copyText() {
    if (await Platform.copyText(buildText(job))) say('Список скопирован — вставьте в мессенджер');
    else setSheet({ type: 'text', text: buildText(job) });
  }
  async function shareText() {
    const r = await Platform.shareText('Запчасти — ' + job.name, buildText(job));
    if (r === 'unsupported') copyText();
  }
  async function offerFile(blob, filename, title, savedMsg) {
    try {
      const r = await Platform.saveFile(blob, filename, title);
      if (r === 'saved') say(savedMsg);
    } catch (e) {
      say('Не удалось сохранить файл');
    }
  }
  async function exportExcel() {
    const rows = [['Объект', job.name], ['Адрес', job.address || ''], ['Дата', today()], [],
      ['№', 'Группа', 'Наименование', 'Размер', 'Кол-во', 'Ед.', 'Примечание']];
    let n = 0;
    sortedGroups(job.items).forEach(g => g.items.forEach(i => rows.push([++n, g.name, i.name, i.size || '', i.qty, i.unit, i.note || ''])));
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 5 }, { wch: 24 }, { wch: 44 }, { wch: 14 }, { wch: 8 }, { wch: 7 }, { wch: 30 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Запчасти');
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    await offerFile(blob, safeName('Запчасти — ' + job.name) + '.xlsx', 'Запчасти — ' + job.name, 'Файл Excel сохранён в «Загрузки»');
  }
  async function backup() {
    const blob = new Blob([JSON.stringify({ app: 'santehkomplekt', version: 1, savedAt: new Date().toISOString(), jobs, works: workList }, null, 1)], { type: 'application/json' });
    await offerFile(blob, 'Сантехкомплект-копия-' + today().replace(/\./g, '-') + '.json', 'Резервная копия', 'Копия сохранена в «Загрузки»');
  }
  async function restore(file) {
    try {
      const data = JSON.parse(await file.text());
      const incoming = backupJobs(data);
      if (!incoming) throw new Error('format');
      const { jobs: merged, added, updated } = mergeJobs(jobs, incoming);
      setJobs(merged);
      // Прайс работ из копии (в старых копиях его нет — тогда ничего не меняется)
      const wr = mergeWorkLists(workList, data && data.works);
      if (wr.added || wr.updated) setWorkList(wr.list);
      setSheet(null);
      const parts = [added && 'добавлено объектов: ' + added, updated && 'обновлено: ' + updated,
        wr.added && 'в прайс работ добавлено: ' + wr.added, wr.updated && 'в прайсе обновлено: ' + wr.updated].filter(Boolean).join(', ');
      say(parts ? parts[0].toUpperCase() + parts.slice(1) : 'Новых объектов нет — всё из копии уже есть на телефоне');
    } catch (e) {
      say('Это не файл копии Сантехкомплекта');
    }
  }
  const canShareText = Platform.canShareText;
  const listCount = job ? job.items.length + (job.works || []).length : 0;
  const groupCounts = useMemo(() => {
    const c = {};
    if (job) job.items.forEach(i => { const g = groupOf(i); c[g] = (c[g] || 0) + 1; });
    return c;
  }, [job]);

  let content;
  if (!job) content = html`<div class="empty">
      <h2>Начните с объекта</h2>
      <p>Каждый объект — отдельный список запчастей: квартира, дом, котельная. Создайте первый, затем выбирайте детали из каталога.</p>
      <button type="button" className="btn primary" onClick=${() => setSheet({ type: 'jobs' })}>Создать объект</button>
      <a className="btn" href="help.html">Как пользоваться приложением</a>
    </div>`;
  else if (tab === 'catalog') content = html`<${CatalogView} job=${job} query=${query}
      onPick=${(part, tapped) => setSheet({ type: 'qty', part, tapped })} onOwn=${name => setSheet({ type: 'own', name })} />`;
  else if (tab === 'works') content = html`<${WorksView} list=${workList} job=${job} query=${workQuery} onQuery=${setWorkQuery}
      onPick=${work => setSheet({ type: 'work', work })} onNew=${name => setSheet({ type: 'editWork', work: null, name })} onSharePrice=${sharePriceList} />`;
  else content = html`<${ListView} job=${job} readOnly=${false} canExcel=${true}
      onEditWork=${i => setSheet({ type: 'work', work: workList.find(x => x.id === i.wid) || { id: i.wid, name: i.name, unit: i.unit, price: i.price, orphan: true } })}
      onStepWork=${(i, d) => {
        const q = stepQty(i, d); setWork(i, q);
        if (q > 0) return;
        const jobId = job.id, index = (job.works || []).findIndex(x => x.key === i.key);
        say('Убрано: ' + i.name, () => {
          updateJob(jobId, j => Object.assign({}, j, { works: restoreItem(j.works || [], i, index) }));
          say('Вернули: ' + i.name);
        });
      }}
      onClientText=${clientText} goWorks=${() => changeTab('works')}
      onEdit=${i => setSheet({ type: 'qty', part: PART_BY_ID[i.pid] || { id: i.pid, name: i.name, unit: i.unit, group: i.group, sizes: [i.size || ''], spec: '' }, size: i.size || '' })}
      onStep=${(i, d) => {
        const q = stepQty(i, d); setItem(i, q);
        if (q > 0) return;
        // Убрали «−» до нуля — 5 секунд можно вернуть; вернётся в тот же объект, даже если уже открыт другой
        const jobId = job.id, index = job.items.findIndex(x => x.key === i.key);
        say('Убрано: ' + fullName(i), () => {
          updateJob(jobId, j => Object.assign({}, j, { items: restoreItem(j.items, i, index) }));
          say('Вернули: ' + fullName(i));
        });
      }}
      onClear=${() => { updateJob(job.id, j => Object.assign({}, j, { items: [], works: [] })); say('Список очищен'); }}
      onCopy=${copyText} onShare=${canShareText ? shareText : null} onExcel=${exportExcel} goCatalog=${() => changeTab('catalog')} onScheme=${() => setSchemeOpen(true)} />`;

  if (locked && pinRec) return html`<${PinScreen} record=${pinRec} onUnlock=${unlock} />`;

  return html`<div class="wrap">
    <header class="top">
      <div class="top-row">
        <button type="button" className="job-btn" onClick=${() => setSheet({ type: 'jobs' })}>
          <span class="meta"><span class="eyebrow">Объект</span><span class="job-name">${job ? job.name : 'Не выбран'}</span></span>
          <${IconChev} />
        </button>
        <button type="button" className="help-btn" aria-label="Настройки" title="Настройки" onClick=${() => setSheet({ type: 'settings' })}><${IconGear} /></button>
        <a className="help-btn" href="help.html" aria-label="Справка: как пользоваться приложением" title="Справка">?</a>
      </div>
      ${job && tab === 'catalog' ? html`<div class="search">
          <${IconSearch} />
          <input id="search" type="search" placeholder="Поиск: муфта 20, американка, ½…" value=${query} onChange=${e => setQuery(e.target.value)} aria-label="Поиск по каталогу" />
          ${query ? html`<button type="button" className="clear" aria-label="Очистить поиск" onClick=${() => setQuery('')}>×</button>` : null}
        </div>
        ${!isSearchQuery(query.trim()) ? html`<nav class="chips" aria-label="Разделы каталога">${CATALOG.map(g => html`<button type="button" key=${g.id} className="chip"
          onClick=${() => scrollToGroup(g.id)}>
          ${g.name}${groupCounts[g.id] ? html`<span class="n">${groupCounts[g.id]}</span>` : null}</button>`)}</nav>` : null}` : null}
    </header>
    ${canInstall ? html`<div class="notice bar"><span>Установите приложение на главный экран — оно будет работать без интернета.</span><button type="button" className="btn primary" onClick=${() => Platform.install()}>Установить</button></div>` : null}
    <main>${content}</main>

    ${job ? html`<nav class="tabbar" aria-label="Разделы"><div class="in">
      <button type="button" className="tab" data-tab="catalog" aria-current=${tab === 'catalog' ? 'page' : undefined} onClick=${() => changeTab('catalog')}>${tab === 'catalog' ? html`<span class="ind"></span>` : null}<${IconBook} />Каталог</button>
      <button type="button" className="tab" data-tab="works" aria-current=${tab === 'works' ? 'page' : undefined} onClick=${() => changeTab('works')}>${tab === 'works' ? html`<span class="ind"></span>` : null}<${IconTool} />Работы</button>
      <button type="button" className="tab" data-tab="list" aria-current=${tab === 'list' ? 'page' : undefined} onClick=${() => changeTab('list')}>${tab === 'list' ? html`<span class="ind"></span>` : null}<${IconList} />Список
        ${listCount ? html`<span class="cnt">${listCount}</span>` : null}</button>
    </div></nav>` : null}
    ${schemeOpen && job ? html`<${SchemeScreen} key=${job.id} job=${job} onClose=${() => setSchemeOpen(false)}
      onChange=${scheme => updateJob(job.id, j => Object.assign({}, j, { scheme }))}
      onParts=${parts => {
        const id = job.id, before = job.items, after = applySchemeParts(before, parts, Date.now());
        updateJob(id, j => Object.assign({}, j, { items: after }));
        say('Детали перенесены в список: ' + parts.length + ' поз.', () => { updateJob(id, j => Object.assign({}, j, { items: before })); say('Список как был'); });
      }}
      onPicture=${blob => offerFile(blob, safeName('Схема - ' + job.name) + '.png', 'Схема разводки', 'Схема сохранена в «Загрузки»')} />` : null}
    ${bday ? html`<${Birthday} onDone=${() => setBday(false)} />` : null}

    ${sheet && sheet.type === 'qty' && job ? html`<${QtySheet} key=${sheet.part.id + (sheet.size || '')} part=${sheet.part} job=${job} lockedSize=${sheet.size} tapped=${sheet.tapped} readOnly=${false}
      onClose=${() => setSheet(null)}
      onSave=${(entry, qty, note) => { setItem(entry, qty, note); setSheet(null);
        say(qty > 0 ? fullName(entry) + ' — ' + qtyUnit(qty, entry.unit) : 'Убрано из списка'); }} />` : null}
    ${sheet && sheet.type === 'own' && job ? html`<${OwnSheet} initialName=${sheet.name} readOnly=${false} onClose=${() => setSheet(null)}
      onSave=${(entry, qty, note) => { setItem(entry, qty, note); setSheet(null); setQuery(''); say(fullName(entry) + ' — ' + qtyUnit(qty, entry.unit)); }} />` : null}
    ${sheet && sheet.type === 'jobs' ? html`<${JobsSheet} jobs=${jobs} currentId=${job && job.id} readOnly=${false}
      onClose=${() => setSheet(null)} onPick=${id => { setCurrentId(id); setSheet(null); }}
      onCreate=${createJob} onDelete=${deleteJob} onRestore=${restore}
      onRename=${(id, name, address) => { updateJob(id, j => Object.assign({}, j, { name, address })); setSheet(null); say('Сохранено'); }} />` : null}
    ${sheet && sheet.type === 'pin' ? html`<${PinSetupSheet} key=${'pin' + sheet.mode} mode=${sheet.mode} record=${pinRec}
      onClose=${() => setSheet(null)} onDone=${rec => pinDone(sheet.mode, rec)} />` : null}
    ${sheet && sheet.type === 'settings' ? html`<${SettingsSheet} jobs=${jobs} onClose=${() => setSheet(null)}
      onBackup=${backup} onRestore=${restore} pinOn=${!!pinRec} onPin=${mode => setSheet({ type: 'pin', mode })} />` : null}
    ${sheet && sheet.type === 'text' ? html`<${TextSheet} text=${sheet.text} title=${sheet.title} onClose=${() => setSheet(null)} />` : null}
    ${sheet && sheet.type === 'work' && job ? html`<${WorkSheet} key=${'w' + sheet.work.id} work=${sheet.work} job=${job}
      onClose=${() => setSheet(null)}
      onEdit=${sheet.work.orphan ? null : () => setSheet({ type: 'editWork', work: workList.find(x => x.id === sheet.work.id) })}
      onSave=${(entry, qty, note, rememberPrice) => {
        setWork(entry, qty, note);
        if (rememberPrice !== undefined) saveWork(entry.wid, { price: rememberPrice });
        setSheet(null);
        say(qty > 0 ? entry.name + ' — ' + qtyUnit(qty, entry.unit) : 'Убрано из объекта');
      }} />` : null}
    ${sheet && sheet.type === 'editWork' ? html`<${EditWorkSheet} key=${'e' + (sheet.work ? sheet.work.id : 'new')} work=${sheet.work} initialName=${sheet.name}
      onClose=${() => setSheet(null)}
      onDelete=${() => deleteWork(sheet.work.id)}
      onSave=${data => {
        const saved = saveWork(sheet.work ? sheet.work.id : null, data);
        setWorkQuery('');
        if (sheet.work) { setSheet(null); say('Сохранено в прайсе'); }
        else if (job) setSheet({ type: 'work', work: saved }); // новую работу — сразу в окно, чтобы добавить в объект
        else { setSheet(null); say('Добавлено в прайс'); }
      }} />` : null}
    ${toast ? html`<div class=${'toast' + (toast.undo ? ' has-act' : '')} key=${toast.id} role="status" aria-live="polite">
      <span>${toast.text}</span>
      ${toast.undo ? html`<button type="button" className="toast-act" onClick=${toast.undo}>Вернуть</button>
        <span class="toast-timer" aria-hidden="true" style=${{ animationDuration: UNDO_MS + 'ms' }}></span>` : null}
    </div>` : null}
  </div>`;
}

ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} />`);
})();
