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
  PIPE_KINDS, FIXTURES, SCHEME_RESERVE, emptyScheme, placeFixture, cornerPos, fixtureOutlets, schemeOutlets,
  segsOf, segLen, pipeLen, nearestOnSeg, snapPoint, routePipe, cleanPts, updateFixture, resizeRoom, schemeTotals, metersWithReserve,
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
function QtySheet({ part, job, lockedSize, onClose, onSave, readOnly }) {
  const sizes = lockedSize !== undefined ? [lockedSize] : part.sizes;
  const [start] = useState(() => { const s = initialSize(part, job.items, lockedSize); return { size: s, form: formFor(job.items, part.id, s) }; });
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
    return html`<button type="button" key=${part.id} className="row" onClick=${() => onPick(part)}>
      <span class="body">
        <span class="name">${part.name}</span>
        ${part.sizes[0] ? html`<span class="marks">${part.sizes.map(s => html`<span key=${s} className=${'mark' + (r.onSizes.has(s) ? ' on' : '')}>${sizeView(s)}</span>`)}</span>` : (part.spec ? html`<span class="spec">${part.spec}</span>` : null)}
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


/* ---------- Схема разводки (проба) ---------- */
const mText = mm => (Math.round(mm / 10) / 100).toFixed(2).replace('.', ',') + ' м';
const cmText = mm => String(Math.round(mm) / 10).replace('.', ',');
// Поле в сантиметрах → мм; не число или вне пределов — null
const cmParse = (v, min, max) => { const n = Number(String(v).trim().replace(',', '.')); return String(v).trim() && n >= min && n <= max ? Math.round(n * 10) : null; };
const KINDS = Object.keys(PIPE_KINDS);
// Прибор рисуется в своих координатах (u вдоль стены, v от стены), матрица ставит его к нужной стене
const fixtureMatrix = (room, f) => ({ top: [1, 0, 0, 1, f.pos, 0], bottom: [-1, 0, 0, -1, f.pos, room.h], left: [0, -1, 1, 0, 0, f.pos], right: [0, 1, -1, 0, room.w, f.pos] })[f.side];
const FIXTURE_ART = {
  sink: t => html`<rect x=${-t.w / 2 + 70} y="120" width=${t.w - 140} height=${t.d - 180} rx="110"/>`,
  kitchen: t => html`<rect x=${-t.w / 2 + 80} y="140" width=${t.w - 160} height=${t.d - 220} rx="50"/>`,
  bath: t => html`<rect x=${-t.w / 2 + 60} y="60" width=${t.w - 120} height=${t.d - 120} rx="180"/>`,
  shower: t => html`<rect x=${-t.w / 2 + 50} y="50" width=${t.w - 100} height=${t.d - 100} rx="60"/>`,
  toilet: t => html`<rect x=${-t.w / 2 + 20} y="10" width=${t.w - 40} height="170" rx="30"/><ellipse cx="0" cy="410" rx="165" ry="215"/>`,
  washer: t => html`<circle cx="0" cy=${t.d / 2} r="190"/>`,
  boiler: () => html`<circle cx="0" cy="225" r="205"/>`,
  riser: () => null,
};

function RoomSheet({ scheme, onSave, onClose }) {
  const [w, setW] = useState(scheme ? cmText(scheme.room.w) : '');
  const [h, setH] = useState(scheme ? cmText(scheme.room.h) : '');
  const [water, setWater] = useState(cmText(scheme ? scheme.run.water : 100));
  const [sewer, setSewer] = useState(cmText(scheme ? scheme.run.sewer : 50));
  const v = { w: cmParse(w, 60, 1500), h: cmParse(h, 60, 1500), water: cmParse(water, 0, 400), sewer: cmParse(sewer, 0, 400) };
  const ok = Object.keys(v).every(k => v[k] != null);
  const field = (label, val, set, ph) => html`<label class="field"><span class="lbl">${label}</span><input inputMode="decimal" autoComplete="off" value=${val} placeholder=${ph} onChange=${e => set(e.target.value)} /></label>`;
  return html`<${Sheet} onClose=${onClose} label="Размер комнаты">
    <h3>Размер комнаты</h3>
    <form onSubmit=${e => { e.preventDefault(); if (ok) onSave(v); }}>
      <div class="sch-two">${field('Ширина, см', w, setW, '240')}${field('Длина, см', h, setH, '180')}</div>
      <p class="sub">На какой высоте от пола идут трубы. Нужно, чтобы посчитать подъемы к выводам.</p>
      <div class="sch-two">${field('Вода, см', water, setWater, '10')}${field('Канализация, см', sewer, setSewer, '5')}</div>
      <button type="submit" className="btn primary block" disabled=${!ok}>${scheme ? 'Сохранить' : 'Начать'}</button>
    </form>
  </${Sheet}>`;
}

function FixtureSheet({ scheme, f, onSave, onDelete, onClose }) {
  const t = FIXTURES[f.type], along = f.side === 'top' || f.side === 'bottom';
  const outs = fixtureOutlets(scheme.room, f).filter(o => o.h != null);
  const [pos, setPos] = useState(cmText(f.pos));
  const [flip, setFlip] = useState(!!f.flip);
  const [hs, setHs] = useState(() => outs.reduce((a, o) => Object.assign(a, { [o.kind]: cmText(o.h) }), {}));
  const p = cmParse(pos, 0, 1500), heights = {};
  outs.forEach(o => { heights[o.kind] = cmParse(hs[o.kind], 0, 400); });
  const ok = p != null && outs.every(o => heights[o.kind] != null);
  return html`<${Sheet} onClose=${onClose} label=${t.name}>
    <h3>${t.name}</h3>
    <form onSubmit=${e => { e.preventDefault(); if (ok) onSave({ pos: p, flip, h: heights }); }}>
      <label class="field"><span class="lbl">${along ? 'От левой стены до середины, см' : 'От верхней стены до середины, см'}</span>
        <input inputMode="decimal" autoComplete="off" value=${pos} onChange=${e => setPos(e.target.value)} /></label>
      ${outs.length ? html`<div class="field"><span class="lbl">Высота выводов от пола, см</span>
        <div class="sch-two">${outs.map(o => html`<label key=${o.kind} class=${'field sch-h ' + o.kind}><span>${PIPE_KINDS[o.kind].name}</span>
          <input inputMode="decimal" autoComplete="off" value=${hs[o.kind]} onChange=${e => setHs(x => Object.assign({}, x, { [o.kind]: e.target.value }))} /></label>`)}</div></div>` : null}
      ${t.c ? html`<button type="button" className="btn" aria-pressed=${flip} onClick=${() => setFlip(x => !x)}>Слив с другой стороны${flip ? ': да' : ''}</button>` : null}
      <button type="submit" className="btn primary block" disabled=${!ok}>Сохранить</button>
      <button type="button" className="btn danger" onClick=${onDelete}>Убрать со схемы</button>
    </form>
  </${Sheet}>`;
}

function SchemeScreen({ job, onChange, onClose }) {
  const s = job.scheme || null;
  const box = useRef(null), svg = useRef(null), past = useRef([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [tool, setTool] = useState('hand'); // hand, вид трубы или place:<тип прибора>
  const [sizes, setSizes] = useState(() => KINDS.reduce((a, k) => Object.assign(a, { [k]: PIPE_KINDS[k].sizes[0] }), {}));
  const [draw, setDraw] = useState(null); // труба, которую ведут: шаги — точки после каждого касания
  const [cur, setCur] = useState(null); // куда встанет точка или прибор, пока палец на экране
  const [drag, setDrag] = useState(null);
  const [win, setWin] = useState(s ? null : { type: 'room' });
  const press = useRef(null);
  const [undoN, setUndoN] = useState(0);

  useEffect(() => {
    const fit = () => setSize({ w: box.current.clientWidth, h: box.current.clientHeight });
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  // «Назад»: сначала закрывается окно, потом сама схема. У каждого свой уровень — своя запись в истории
  const closeWin = () => { setWin(null); if (!s) onClose(); };
  const closers = useRef(null);
  closers.current = { win: closeWin, scheme: onClose };
  useEffect(() => { Platform.setBackHandler(() => closers.current.scheme()); return () => Platform.setBackHandler(null); }, []);
  useEffect(() => { Platform.setBackHandler(win ? () => closers.current.win() : null, 1); }, [!!win]);

  const commit = next => { if (s) past.current.push(s); setUndoN(past.current.length); onChange(next); };
  const isPipe = KINDS.includes(tool);
  const pts = draw ? draw.steps[draw.steps.length - 1] : null;
  const last = pts && pts[pts.length - 1];
  const finish = (d = draw) => {
    const list = d && cleanPts(d.steps[d.steps.length - 1]);
    if (list && list.length > 1) commit(Object.assign({}, s, { pipes: s.pipes.concat({ id: uid(), kind: d.kind, size: d.size, pts: list }) }));
    setDraw(null); setCur(null);
  };
  const pickTool = t => { if (draw) finish(); setCur(null); setTool(x => (x === t ? 'hand' : t)); };
  const undo = () => {
    if (draw) { setDraw(draw.steps.length > 1 ? Object.assign({}, draw, { steps: draw.steps.slice(0, -1) }) : null); return; }
    const prev = past.current.pop();
    setUndoN(past.current.length);
    if (prev) onChange(prev);
  };

  const room = s ? s.room : { w: 2400, h: 1800 };
  const M = 30, k = Math.max(.01, Math.min((size.w - 2 * M) / room.w, (size.h - 2 * M) / room.h));
  const ox = (size.w - room.w * k) / 2, oy = (size.h - room.h * k) / 2;
  const X = x => ox + x * k, Y = y => oy + y * k;
  const tol = 24 / k; // радиус прилипания — 24 px на экране, при любом размере комнаты
  const at = e => { const r = svg.current.getBoundingClientRect(); return { x: Math.max(0, Math.min(room.w, (e.clientX - r.left - ox) / k)), y: Math.max(0, Math.min(room.h, (e.clientY - r.top - oy) / k)) }; };
  const inside = (f, p) => {
    const t = FIXTURES[f.type], a = f.side === 'top' || f.side === 'bottom' ? p.x : p.y;
    const deep = { top: p.y, bottom: room.h - p.y, left: p.x, right: room.w - p.x }[f.side];
    return Math.abs(a - f.pos) <= t.w / 2 && deep <= t.d;
  };
  const hitPipe = p => s.pipes.map(q => ({ q, d: Math.min.apply(null, segsOf(q.pts).map(g => { const n = nearestOnSeg(p, g); return Math.hypot(n.x - p.x, n.y - p.y); })) }))
    .filter(h => h.d <= 16 / k).sort((a, b) => a.d - b.d)[0];
  const preview = p => (isPipe ? snapPoint(s, tool, p, last, tol) : Object.assign({ type: tool.slice(6) }, placeFixture(room, tool.slice(6), p.x, p.y)));

  const onDown = e => {
    if (!s || !e.isPrimary) return;
    svg.current.setPointerCapture(e.pointerId);
    const p = at(e);
    press.current = { p, moved: false };
    if (tool !== 'hand') { setCur(preview(p)); return; }
    const pipe = hitPipe(p), f = s.fixtures.slice().reverse().find(q => inside(q, p));
    press.current.f = f;
    // На приборе труба выбирается, только если попали точно в нее
    press.current.pipe = pipe && (!f || pipe.d <= 8 / k) ? pipe.q : null;
    if (f) press.current.grab = (f.side === 'top' || f.side === 'bottom' ? p.x : p.y) - f.pos;
  };
  const onMove = e => {
    if (!s || !e.isPrimary) return;
    const p = at(e), pr = press.current;
    if (tool !== 'hand') { if (pr || e.pointerType === 'mouse') setCur(preview(p)); return; }
    if (!pr || !pr.f) return;
    if (!pr.moved && Math.hypot(p.x - pr.p.x, p.y - pr.p.y) * k < 8) return;
    pr.moved = true;
    const to = placeFixture(room, pr.f.type, p.x, p.y);
    // За какое место взяли прибор, за то и тянем; у новой стены — за середину
    if (to.side === pr.f.side) to.pos = cornerPos(room, pr.f.type, to.side, (to.side === 'top' || to.side === 'bottom' ? p.x : p.y) - pr.grab);
    setDrag(Object.assign({ id: pr.f.id }, to));
  };
  const onUp = e => {
    const pr = press.current;
    press.current = null;
    if (!s || !pr) return;
    const p = at(e);
    if (tool === 'hand') {
      if (drag) { commit(updateFixture(s, drag.id, { side: drag.side, pos: drag.pos })); setDrag(null); }
      else if (pr.pipe) setWin({ type: 'pipe', id: pr.pipe.id });
      else if (pr.f) setWin({ type: 'fixture', id: pr.f.id });
      return;
    }
    const c = preview(p);
    setCur(null);
    if (!isPipe) {
      commit(Object.assign({}, s, { fixtures: s.fixtures.concat({ id: uid(), type: c.type, side: c.side, pos: c.pos }) }));
      setTool('hand');
      return;
    }
    const q = { x: c.x, y: c.y };
    if (!draw) { setDraw({ kind: tool, size: sizes[tool], steps: [[q]] }); return; }
    if (q.x === last.x && q.y === last.y) return;
    const next = Object.assign({}, draw, { steps: draw.steps.concat([pts.concat(routePipe(room, last, q))]) });
    // Дошли до вывода или до другой трубы — труба готова
    if (c.on !== 'free') finish(next); else setDraw(next);
  };
  const onCancel = () => { press.current = null; setCur(null); setDrag(null); };

  const view = s && drag ? updateFixture(s, drag.id, { side: drag.side, pos: drag.pos }) : s;
  const totals = useMemo(() => (view ? schemeTotals(view) : { rows: [], missing: [] }), [view]);
  // Вывод закрашен, если к нему подошла труба (у стояка — если от него хоть одна идет)
  const joined = o => (o.h != null ? !totals.missing.some(m => m.f === o.f && m.kind === o.kind) : view.pipes.some(p => p.kind === o.kind && p.pts.some(q => q.x === o.x && q.y === o.y)));
  const route = cur && isPipe && last ? [last].concat(routePipe(room, last, cur)) : null;
  const sel = win && win.type === 'pipe' && s ? s.pipes.find(p => p.id === win.id) : null;
  const selF = win && win.type === 'fixture' && s ? s.fixtures.find(f => f.id === win.id) : null;
  const path = list => list.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join('');
  const labels = list => segsOf(list).filter(g => segLen(g) * k > 34).map((g, i) => html`<text key=${i} class="sch-len" x=${X((g[0].x + g[1].x) / 2)} y=${Y((g[0].y + g[1].y) / 2) + (g[0].y === g[1].y ? 18 : 4)}>${mText(segLen(g))}</text>`);
  const dragF = drag && view.fixtures.find(f => f.id === drag.id);
  const posText = f => (f.side === 'top' || f.side === 'bottom' ? 'От левой стены ' : 'От верхней стены ') + cmText(f.pos) + ' см до середины';
  const hint = !s ? '' : dragF ? posText(dragF)
    : cur && !isPipe ? FIXTURES[cur.type].name + '. ' + posText(cur)
    : route ? 'Участок ' + mText(pipeLen(route)) + (cur.on === 'outlet' ? ', до вывода' : cur.on === 'pipe' ? ', врезка в трубу' : '')
    : cur ? { outlet: 'Начало от вывода', pipe: 'Начало от трубы: врезка', free: 'Начало с этого места' }[cur.on]
    : draw ? 'Теперь поворот или конец трубы. Закончить на свободном месте - «Готово»'
    : isPipe ? 'Коснитесь места, откуда идет труба: стояк, вывод прибора или другая труба'
    : tool !== 'hand' ? FIXTURES[tool.slice(6)].name + ': коснитесь нужной стены'
    : !s.fixtures.length ? 'Сначала поставьте стояк и приборы, потом проведите трубы'
    : 'Прибор можно перетащить. Нажмите на прибор или трубу, чтобы изменить';

  const drawFixture = (f, ghost) => {
    const t = FIXTURES[f.type], c = fixtureMatrix(room, f);
    return html`<g key=${f.id || 'ghost'} class=${'sch-f' + (ghost ? ' ghost' : '')}>
      <g transform=${`translate(${ox} ${oy}) scale(${k}) matrix(${c.join(' ')})`}><rect class="body" x=${-t.w / 2} y="0" width=${t.w} height=${t.d} rx="40"/>${FIXTURE_ART[f.type](t)}</g></g>`;
  };
  // Подписи — поверх труб, в глубине прибора, чтобы не закрывать выводы у стены
  const fixtureName = f => {
    const t = FIXTURES[f.type], c = fixtureMatrix(room, f), v = t.d * .7;
    return html`<text key=${'t' + f.id} class="sch-name" x=${X(c[2] * v + c[4])} y=${Y(c[3] * v + c[5]) + 4}>${t.name}</text>`;
  };
  // Окно открывается по отрыву пальца. Без preventDefault телефон следом пришлет клик в то же место — уже по окну
  const noClick = e => { if (e.cancelable) e.preventDefault(); };
  return html`<div class="scheme" role="dialog" aria-label="Схема разводки">
    <header class="sch-top">
      <button type="button" className="help-btn" aria-label="Закрыть схему" onClick=${onClose}>‹</button>
      <div class="sch-title"><b>Схема разводки</b><span>${job.name}</span></div>
      ${s ? html`<button type="button" className="btn sch-room" onClick=${() => setWin({ type: 'room' })}>${cmText(room.w)} × ${cmText(room.h)} см</button>` : null}
    </header>
    <p class=${'sch-hint' + (cur || drag ? ' live' : '')} aria-live="polite">${hint}</p>
    <div class="sch-box" ref=${box}>
      <svg ref=${svg} width=${size.w} height=${size.h} onPointerDown=${onDown} onPointerMove=${onMove} onPointerUp=${onUp} onPointerCancel=${onCancel} onTouchEnd=${noClick} onPointerLeave=${() => { if (!press.current) setCur(null); }}>
        ${view && size.w ? html`
          <rect class="sch-walls" x=${ox} y=${oy} width=${room.w * k} height=${room.h * k}/>
          <text class="sch-dim" x=${X(room.w / 2)} y=${oy - 10}>${cmText(room.w)} см</text>
          <text class="sch-dim" transform=${`translate(${X(room.w) + 18} ${Y(room.h / 2)}) rotate(90)`}>${cmText(room.h)} см</text>
          ${view.fixtures.map(f => drawFixture(f))}
          ${view.pipes.map(p => html`<path key=${p.id} class=${'sch-p ' + p.kind + (p.size === 'Ø110' ? ' wide' : '') + (sel === p ? ' sel' : '') + (isPipe && tool !== p.kind ? ' dim' : '')} d=${path(p.pts)}/>`)}
          ${schemeOutlets(view).map(o => html`<circle key=${o.f + o.kind} class=${'sch-o ' + o.kind + (joined(o) ? ' on' : '') + (isPipe && tool !== o.kind ? ' dim' : '')} cx=${X(o.x)} cy=${Y(o.y)} r=${isPipe && tool === o.kind ? 8 : 4.5}/>`)}
          ${view.fixtures.map(fixtureName)}
          ${sel ? labels(sel.pts) : null}
          ${pts ? html`<path class=${'sch-p now ' + draw.kind} d=${path(pts)}/>${pts.map((p, i) => html`<circle key=${i} class=${'sch-o on ' + draw.kind} cx=${X(p.x)} cy=${Y(p.y)} r="5"/>`)}${labels(pts)}` : null}
          ${route ? html`<path class=${'sch-p next ' + tool} d=${path(route)}/>` : null}
          ${cur && isPipe ? html`<path class="sch-cross" d=${`M${ox} ${Y(cur.y)}H${X(room.w)}M${X(cur.x)} ${oy}V${Y(room.h)}`}/><circle class=${'sch-aim ' + tool + (cur.on !== 'free' ? ' hit' : '')} cx=${X(cur.x)} cy=${Y(cur.y)} r="13"/>` : null}
          ${cur && !isPipe ? drawFixture(cur, true) : null}` : null}
      </svg>
    </div>
    ${s ? html`<div class="sch-bottom">
      <button type="button" className="sch-sum" onClick=${() => setWin({ type: 'totals' })}>
        ${totals.rows.length ? totals.rows.map(r => html`<span key=${r.kind + r.size} class=${r.kind}>${r.size} <b>${fmtQty(metersWithReserve(r.mm))} м</b></span>`) : html`<span>Труб пока нет</span>`}
        ${totals.missing.length ? html`<span class="miss">Не подключено: ${totals.missing.length}</span>` : null}
      </button>
      ${isPipe ? html`<div class="sch-row sizes">${PIPE_KINDS[tool].sizes.map(z => html`<button type="button" key=${z} className="size" aria-pressed=${sizes[tool] === z}
        onClick=${() => { setSizes(x => Object.assign({}, x, { [tool]: z })); if (draw) setDraw(Object.assign({}, draw, { size: z })); }}>${z}</button>`)}</div>` : null}
      <div class="sch-row">${KINDS.map(q => html`<button type="button" key=${q} className=${'btn sch-kind ' + q} aria-pressed=${tool === q} onClick=${() => pickTool(q)}>${PIPE_KINDS[q].name}</button>`)}</div>
      <div class="sch-row">
        <button type="button" className="btn" onClick=${() => { if (draw) finish(); setTool('hand'); setWin({ type: 'add' }); }}>+ Прибор</button>
        <button type="button" className="btn" disabled=${!draw && !undoN} onClick=${undo}>Отменить</button>
        <button type="button" className="btn primary" disabled=${!isPipe} onClick=${() => { finish(); setTool('hand'); }}>Готово</button>
      </div>
    </div>` : null}

    ${win && win.type === 'room' ? html`<${RoomSheet} scheme=${s} onClose=${closeWin} onSave=${v => {
      const next = s ? resizeRoom(s, v.w, v.h) : emptyScheme(v.w, v.h);
      commit(Object.assign({}, next, { run: { water: v.water, sewer: v.sewer } })); setWin(null); }} />` : null}
    ${win && win.type === 'add' ? html`<${Sheet} onClose=${closeWin} label="Что поставить">
      <h3>Что поставить</h3>
      <div class="sch-add">${Object.keys(FIXTURES).map(t => html`<button type="button" key=${t} className="btn" onClick=${() => { setWin(null); setTool('place:' + t); }}>${FIXTURES[t].name}</button>`)}</div>
    </${Sheet}>` : null}
    ${selF ? html`<${FixtureSheet} key=${selF.id} scheme=${s} f=${selF} onClose=${closeWin}
      onSave=${patch => { commit(updateFixture(s, selF.id, patch)); setWin(null); }}
      onDelete=${() => { commit(Object.assign({}, s, { fixtures: s.fixtures.filter(f => f.id !== selF.id) })); setWin(null); }} />` : null}
    ${sel ? html`<${Sheet} onClose=${closeWin} label="Труба">
      <h3>${PIPE_KINDS[sel.kind].name}, ${sel.size}</h3>
      <p class="sub">По плану ${mText(pipeLen(sel.pts))}, без подъемов к выводам</p>
      <div class="sizes">${PIPE_KINDS[sel.kind].sizes.map(z => html`<button type="button" key=${z} className="size" aria-pressed=${sel.size === z}
        onClick=${() => { if (z !== sel.size) commit(Object.assign({}, s, { pipes: s.pipes.map(p => (p === sel ? Object.assign({}, p, { size: z }) : p)) })); }}>${z}</button>`)}</div>
      <button type="button" className="btn danger" onClick=${() => { commit(Object.assign({}, s, { pipes: s.pipes.filter(p => p !== sel) })); setWin(null); }}>Убрать трубу</button>
    </${Sheet}>` : null}
    ${win && win.type === 'totals' ? html`<${Sheet} onClose=${closeWin} label="Сколько трубы">
      <h3>Сколько трубы</h3>
      ${totals.rows.length ? html`<table class="sch-table"><thead><tr><th>Труба</th><th>По схеме</th><th>С запасом ${SCHEME_RESERVE}%</th></tr></thead>
        <tbody>${totals.rows.map(r => html`<tr key=${r.kind + r.size}><td>${PIPE_KINDS[r.kind].name} ${r.size}</td><td>${mText(r.mm)}</td><td><b>${fmtQty(metersWithReserve(r.mm))} м</b></td></tr>`)}</tbody></table>
        <p class="sub">Подъемы к выводам посчитаны. Общий участок двух труб одного диаметра считается один раз, как разводка тройниками.</p>` : html`<p class="sub">Проведите трубы, и здесь появится метраж.</p>`}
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
      onPick=${part => setSheet({ type: 'qty', part })} onOwn=${name => setSheet({ type: 'own', name })} />`;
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
      onChange=${scheme => updateJob(job.id, j => Object.assign({}, j, { scheme }))} />` : null}
    ${bday ? html`<${Birthday} onDone=${() => setBday(false)} />` : null}

    ${sheet && sheet.type === 'qty' && job ? html`<${QtySheet} key=${sheet.part.id + (sheet.size || '')} part=${sheet.part} job=${job} lockedSize=${sheet.size} readOnly=${false}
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
