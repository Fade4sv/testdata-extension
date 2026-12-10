import { ENTITIES, TABS, ENTITY_BY_ID, REGIONS } from './lib/catalog.js';
import { randomString, stringBreaks, stringPresets, randomDigitsString, SEPARATOR_LIST, SETS } from './lib/strings.js';
import { escapeHtml } from './lib/utils.js';
import { loadEntries, saveEntries, newEntryId } from './lib/store.js';

const $ = (id) => document.getElementById(id);

const COPY_ICON = `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
  <path d="M4 3.2h6.2l1.8 1.8v6.4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4.2a1 1 0 0 1 1-1Z"
        fill="none" stroke="currentColor" stroke-width="1.2" />
  <path d="M6.5 5.2h6.2l1.8 1.8v6.4a1 1 0 0 1-1 1H6.5a1 1 0 0 1-1-1V6.2a1 1 0 0 1 1-1Z"
        fill="var(--card)" stroke="currentColor" stroke-width="1.2" />
</svg>`;

const REGEN_ICON = `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
  <path d="M13 8a5 5 0 1 1-1.6-3.7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
  <path d="M13.4 2.6v2.9h-2.9" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const EDIT_ICON = `<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
  <path d="M11.2 2.6 13.4 4.8 5.6 12.6 3 13l.4-2.6 7.8-7.8Z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
</svg>`;

const TRASH_ICON = `<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
  <path d="M3.5 4.5h9M6.3 4.5V3.2h3.4v1.3M4.7 4.5l.5 8.1h5.6l.5-8.1" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const state = {
  tab: 'numbers',
  search: '',
  detail: null,
  values: {},
  entries: {},          // { tab: [ {id, name, value} ] }
  editingId: null,      // id редактируемой записи
  adding: false,
  ownValue: '',
  strOpts: { min: 8, max: 8, upper: false, lower: true, digits: false, special: false, invisible: false, emoji: false, allCaps: false },
  numOpts: { min: 11, max: 11, sep: 'none', leadingZeros: false, letters: false },
};

const SEARCH_HINTS = {
  numbers: 'Поиск по цифровым значениям: снилс, инн, кадастр…',
  latin: 'Поиск по латинским наборам: xss, пробел, длинная…',
  cyrillic: 'Поиск по кириллическим наборам: xss, пробел, длинная…',
  mixed: 'Поиск по смешанным наборам: xss, эмодзи, невидимые…',
  refs: 'Поиск по регионам: код или название…',
};

// ── Копирование ────────────────────────────────────────────────────────────
async function copy(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast(text === '' ? 'Скопировано: пустая строка' : 'Скопировано: ' + text);
  if (btn) {
    btn.classList.add('copied');
    setTimeout(() => btn.classList.remove('copied'), 700);
  }
}

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg.length > 90 ? msg.slice(0, 87) + '…' : msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1400);
}

function visibleText(s) {
  if (s === '') return '(пусто)';
  return String(s)
    .replace(/\u200B/g, '[ZWSP]')
    .replace(/\u00A0/g, '[NBSP]')
    .replace(/\uFEFF/g, '[BOM]')
    .replace(/\u00AD/g, '[SHY]')
    .replace(/\u200E/g, '[LRM]')
    .replace(/\t/g, '[TAB]')
    .replace(/\u202E/g, '[RLO]')
    .replace(/\u0301/g, '[´]')
    .replace(/\u0302/g, '[ˆ]')
    .replace(/\u0303/g, '[˜]');
}

function shortText(s, max = 64) {
  const v = visibleText(s);
  return v.length > max ? v.slice(0, max - 1) + '…' : v;
}

const copyButton = (value, cls = '') =>
  `<button class="copy-btn ${cls}" data-copy="${escapeHtml(value)}" title="Скопировать">${COPY_ICON}</button>`;

// Значение и кнопка копирования — в одной строке: копия приклеена к тексту,
// поэтому строка занимает меньше места по ширине.
const valueLine = (value, max = 64) =>
  `<div class="item-line">
     <span class="item-value" title="${escapeHtml(visibleText(value))}">${escapeHtml(shortText(value, max))}</span>
     ${copyButton(value)}
   </div>`;

// ── Генерация ──────────────────────────────────────────────────────────────
function genEntity(id) {
  const e = ENTITY_BY_ID[id];
  const out = e.gen();
  state.values[id] = typeof out === 'string'
    ? { value: out, extra: null }
    : { value: out.value, extra: out.bik ? { bik: out.bik } : null };
  return state.values[id];
}

const getEntityValue = (id) => state.values[id] || genEntity(id);

// ── Подписи блока «Вы настраиваете» ────────────────────────────────────────
const rangeText = (o) => {
  const lo = Math.min(o.min, o.max);
  const hi = Math.max(o.min, o.max);
  return lo === hi ? String(lo) : lo + '–' + hi;
};

function numbersLabel(o) {
  return `Своё числовое значение: ${rangeText(o)} цифр`;
}

function numbersSummary(o) {
  const sepTitle = SEPARATOR_LIST.find((x) => x.id === o.sep)?.title || 'без разделителей';
  return `разделители: ${sepTitle}${o.leadingZeros ? ' · ведущие нули разрешены' : ''}${o.letters ? ' · с буквами' : ''}`;
}

function stringsLabel(o) {
  return `Своя строка: ${rangeText(o)} символов`;
}

function stringsSummary(o) {
  return [
    o.allCaps ? 'ВСЕ ЗАГЛАВНЫЕ' : [o.upper && 'заглавные', o.lower && 'строчные'].filter(Boolean).join(' и '),
    o.digits && 'цифры', o.special && 'спецсимволы',
    o.invisible && 'невидимый символ', o.emoji && 'эмодзи',
  ].filter(Boolean).join(', ') || 'без символов';
}

// ── Вкладки ────────────────────────────────────────────────────────────────
function renderTabs() {
  $('tabs').innerHTML = TABS.map(
    (t) => `<button data-tab="${t.id}" class="${t.id === state.tab ? 'active' : ''}">${escapeHtml(t.title)}</button>`
  ).join('');
  $('tabs').querySelectorAll('button').forEach((b) => {
    b.onclick = () => {
      state.tab = b.dataset.tab;
      state.search = '';
      state.adding = false;
      state.editingId = null;
      $('search').value = '';
      $('search').placeholder = SEARCH_HINTS[state.tab] || 'Поиск…';
      showList();
    };
  });
}

function showList() {
  state.detail = null;
  $('detail').hidden = true;
  $('browse').hidden = false;
  renderTabs();
  renderList();
}

// ── Пользовательские записи ────────────────────────────────────────────────
const entriesOf = (tab) => state.entries[tab] || [];

async function persist() {
  await saveEntries(state.entries);
}

function addEntry(tab, name, value) {
  state.entries[tab] = entriesOf(tab).concat([{ id: newEntryId(), name, value }]);
  persist();
}

function updateEntry(tab, id, name, value) {
  state.entries[tab] = entriesOf(tab).map((e) => (e.id === id ? { ...e, name, value } : e));
  persist();
}

function deleteEntry(tab, id) {
  state.entries[tab] = entriesOf(tab).filter((e) => e.id !== id);
  persist();
}

function entryFormHtml(entry) {
  const isEdit = !!entry;
  return `<div class="card entry-form" data-form="${isEdit ? entry.id : 'new'}">
    <div class="row-head"><span class="muted">${isEdit ? 'Изменить запись' : 'Новая запись'}</span></div>
    <label class="form-label">Название <span class="req">*</span>
      <input id="ef-name" type="text" placeholder="Например: СНИЛС ребёнка" value="${isEdit ? escapeHtml(entry.name) : ''}" />
    </label>
    <label class="form-label">Значение
      <textarea id="ef-value" rows="2" placeholder="Вставьте значение">${isEdit ? escapeHtml(entry.value) : ''}</textarea>
    </label>
    <div class="form-actions">
      <button class="ghost" id="ef-cancel">Отмена</button>
      <button class="primary" id="ef-save">${isEdit ? 'Сохранить' : 'Добавить'}</button>
    </div>
  </div>`;
}

function bindEntryForms() {
  const form = document.querySelector('.entry-form');
  if (!form) return;
  const id = form.dataset.form;
  const isEdit = id !== 'new';
  const name = $('ef-name');
  const value = $('ef-value');

  const save = () => {
    const n = name.value.trim();
    const v = value.value;
    if (!n) { name.focus(); toast('Укажите название'); return; }
    if (isEdit) {
      updateEntry(state.tab, id, n, v);
      state.editingId = null;
      toast('Запись изменена');
    } else {
      addEntry(state.tab, n, v);
      state.adding = false;
      toast('Запись добавлена');
    }
    renderList();
  };

  $('ef-save').onclick = save;
  $('ef-cancel').onclick = () => {
    state.adding = false;
    state.editingId = null;
    renderList();
  };
  form.onkeydown = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
    if (e.key === 'Escape') $('ef-cancel').click();
  };
  name.focus();
}

function userRowsHtml(q) {
  const list = entriesOf(state.tab).filter(
    (e) => !q || e.name.toLowerCase().includes(q) || String(e.value).toLowerCase().includes(q)
  );
  if (!list.length) return '';
  return `<div class="group-title user-title">Мои записи</div>` +
    list.map((e) => (state.editingId === e.id
      ? entryFormHtml(e)
      : `<div class="item user-item">
          <div>
            <div class="item-label">${escapeHtml(e.name)}</div>
            ${valueLine(e.value)}
          </div>
          <button class="icon-btn" data-edit="${e.id}" title="Изменить">${EDIT_ICON}</button>
          <button class="icon-btn danger" data-del="${e.id}" title="Удалить">${TRASH_ICON}</button>
        </div>`)).join('');
}

function bindUserRowActions() {
  document.querySelectorAll('[data-edit]').forEach((el) => {
    el.onclick = () => {
      state.adding = false;
      state.editingId = el.dataset.edit;
      renderList();
    };
  });
  document.querySelectorAll('[data-del]').forEach((el) => {
    el.onclick = () => {
      deleteEntry(state.tab, el.dataset.del);
      if (state.editingId === el.dataset.del) state.editingId = null;
      toast('Запись удалена');
      renderList();
    };
  });
  bindEntryForms();
}

// ── Блок «своё значение» над панелью настроек ──────────────────────────────
function ownBlockHtml(kindLabel, paramsSummary) {
  return `<div class="own-block card">
    <div class="own-head">
      <span class="own-badge">Вы настраиваете</span>
      <button class="ghost" id="own-regen">Обновить</button>
    </div>
    <div class="own-label">${escapeHtml(kindLabel)}</div>
    <div class="value-row">
      <div class="own-value" id="own-value" title="${escapeHtml(visibleText(state.ownValue))}">${escapeHtml(shortText(state.ownValue, 120))}</div>
      <button class="copy-btn" id="own-copy" title="Скопировать">${COPY_ICON}</button>
    </div>
    <div class="own-summary">${escapeHtml(paramsSummary)}</div>
  </div>`;
}

function bindOwnBlock(regenerate) {
  $('own-copy').onclick = (ev) => copy(state.ownValue, ev.currentTarget);
  $('own-regen').onclick = () => {
    regenerate();
    $('own-value').textContent = shortText(state.ownValue, 120);
    $('own-value').title = visibleText(state.ownValue);
  };
}

// Обновить блок «Вы настраиваете» без перерисовки списка: иначе поле ввода
// теряет фокус на каждом символе.
function syncNumbersOwn() {
  state.ownValue = randomDigitsString(state.numOpts);
  const el = $('own-value');
  if (!el) return;
  el.textContent = shortText(state.ownValue, 120);
  el.title = visibleText(state.ownValue);
  const lbl = document.querySelector('.own-label');
  const sum = document.querySelector('.own-summary');
  if (lbl) lbl.textContent = numbersLabel(state.numOpts);
  if (sum) sum.textContent = numbersSummary(state.numOpts);
}

function syncStringsOwn() {
  state.ownValue = randomString(state.tab, state.strOpts);
  const el = $('own-value');
  if (!el) return;
  el.textContent = shortText(state.ownValue, 120);
  el.title = visibleText(state.ownValue);
  const lbl = document.querySelector('.own-label');
  const sum = document.querySelector('.own-summary');
  if (lbl) lbl.textContent = stringsLabel(state.strOpts);
  if (sum) sum.textContent = stringsSummary(state.strOpts);
}

// Пересоздать одно значение, не трогая остальной список.
function bindRegen() {
  document.querySelectorAll('[data-regen]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.regen;
      const v = genEntity(id);
      const row = btn.closest('.item');
      const valEl = row ? row.querySelector('.item-value') : null;
      if (valEl) {
        valEl.textContent = shortText(v.value);
        valEl.title = visibleText(v.value);
      }
      if (row) row.querySelectorAll('[data-copy]').forEach((b) => { b.dataset.copy = v.value; });
      btn.classList.add('spin');
      setTimeout(() => btn.classList.remove('spin'), 450);
      toast('Значение обновлено');
    };
  });
}

// ── Список ─────────────────────────────────────────────────────────────────
function keepActiveTabVisible() {
  const el = document.querySelector('.tabs button.active');
  if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function renderList() {
  const q = state.search.trim().toLowerCase();
  if (state.tab === 'refs') return renderRefs(q);
  if (state.tab === 'numbers') return renderNumbers(q);
  return renderStrings(q);
}

function renderNumbers(q) {
  const o = state.numOpts;
  state.ownValue = randomDigitsString(o);

  const items = ENTITIES.filter((e) => !q || e.title.toLowerCase().includes(q) || e.id.includes(q));

  $('list').innerHTML = `
    ${ownBlockHtml(numbersLabel(o), numbersSummary(o))}

    <div class="card gen-controls">
      <div class="row-head"><span class="muted">Параметры своей строки</span></div>
      <label>Цифр от <input type="number" id="n-min" min="0" max="1000" value="${o.min}"> до
        <input type="number" id="n-max" min="0" max="1000" value="${o.max}"></label>
      <label>Разделитель
        <select id="n-sep">${SEPARATOR_LIST.map((s) => `<option value="${s.id}" ${s.id === o.sep ? 'selected' : ''}>${escapeHtml(s.title)}</option>`).join('')}</select>
      </label>
      <label><input type="checkbox" id="n-lead" ${o.leadingZeros ? 'checked' : ''}> Разрешить ведущие нули</label>
      <label><input type="checkbox" id="n-letters" ${o.letters ? 'checked' : ''}> Подмешивать буквы</label>
    </div>

    ${state.adding ? entryFormHtml(null) : ''}

    ${items.length ? items.map((e) => {
    const v = getEntityValue(e.id);
    return `<div class="item" data-entity="${e.id}">
        <div>
          <div class="item-label">${escapeHtml(e.title)}</div>
          ${valueLine(v.value)}
        </div>
        <button class="regen-btn" data-regen="${e.id}" title="Сгенерировать заново">${REGEN_ICON}</button>
        <button class="arrow" data-open="${e.id}" title="Варианты и проверка">›</button>
      </div>`;
  }).join('') : (q ? `<div class="empty">Ничего не найдено по «${escapeHtml(state.search)}»</div>` : '')}

    ${userRowsHtml(q)}`;

  bindCopy();
  bindOpen();
  bindRegen();
  bindUserRowActions();

  bindOwnBlock(() => { state.ownValue = randomDigitsString(state.numOpts); });

  const readNums = (normalize) => {
    const n = {
      min: Math.max(0, Math.min(1000, +$('n-min').value || 0)),
      max: Math.max(0, Math.min(1000, +$('n-max').value || 0)),
      sep: $('n-sep').value,
      leadingZeros: $('n-lead').checked,
      letters: $('n-letters').checked,
    };
    if (normalize) {
      if (n.max < n.min) n.max = n.min;
      if (String(n.min) !== $('n-min').value) $('n-min').value = n.min;
      if (String(n.max) !== $('n-max').value) $('n-max').value = n.max;
    }
    state.numOpts = n;
    syncNumbersOwn();
  };
  ['n-min', 'n-max'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.oninput = () => readNums(false);
    el.onchange = () => readNums(true);
    el.onblur = () => readNums(true);
  });
  ['n-lead', 'n-letters'].forEach((id) => {
    const el = $(id);
    if (el) el.onchange = () => readNums(true);
  });
  if ($('n-sep')) $('n-sep').onchange = () => readNums(true);
}

function renderStrings(q) {
  const kind = state.tab;
  const o = state.strOpts;
  state.ownValue = randomString(kind, o);

  const presets = stringPresets(kind).filter((p) => !q || `${p.title} ${p.group} ${p.value}`.toLowerCase().includes(q));
  const groups = {};
  for (const p of presets) (groups[p.group] ||= []).push(p);

  $('list').innerHTML = `
    ${ownBlockHtml(stringsLabel(o), stringsSummary(o))}

    <div class="card gen-controls">
      <div class="row-head"><span class="muted">Параметры своей строки</span></div>
      <label>Длина от <input type="number" id="o-min" min="0" max="2000" value="${o.min}"> до
        <input type="number" id="o-max" min="0" max="2000" value="${o.max}"></label>
      <label class="caps-row"><input type="checkbox" id="o-caps" ${o.allCaps ? 'checked' : ''}>
        <span class="caps-text"><b>ВСЕ ЗАГЛАВНЫЕ</b><span class="caps-hint">каждый символ → верхний регистр</span></span>
      </label>
      <label><input type="checkbox" id="o-upper" ${o.upper ? 'checked' : ''}> Заглавные</label>
      <label><input type="checkbox" id="o-lower" ${o.lower ? 'checked' : ''}> Строчные</label>
      <label><input type="checkbox" id="o-digits" ${o.digits ? 'checked' : ''}> Цифры</label>
      <label><input type="checkbox" id="o-special" ${o.special ? 'checked' : ''}> Спецсимволы</label>
      <label><input type="checkbox" id="o-invisible" ${o.invisible ? 'checked' : ''}> Невидимый символ внутри</label>
      <label><input type="checkbox" id="o-emoji" ${o.emoji ? 'checked' : ''}> Эмодзи в конце</label>
    </div>

    ${state.adding ? entryFormHtml(null) : ''}

    ${presets.length
      ? Object.entries(groups).map(([g, arr]) => `<div class="group-title">${escapeHtml(g)}</div>` +
        arr.map((p) => `<div class="item">
          <div>
            <div class="item-label">${escapeHtml(p.title)}</div>
            ${valueLine(p.value)}
          </div>
          <button class="arrow" data-open="__string" title="Границы и ломальщики">›</button>
        </div>`).join('')).join('')
      : `<div class="empty">Ничего не найдено по «${escapeHtml(state.search)}»`}

    ${userRowsHtml(q)}`;

  bindCopy();
  bindOpen();
  bindUserRowActions();
  bindOwnBlock(() => { state.ownValue = randomString(kind, state.strOpts); });

  const readOpts = (normalize) => {
    const n = {
      min: Math.max(0, Math.min(2000, +$('o-min').value || 0)),
      max: Math.max(0, Math.min(2000, +$('o-max').value || 0)),
      upper: $('o-upper').checked,
      lower: $('o-lower').checked,
      digits: $('o-digits').checked,
      special: $('o-special').checked,
      invisible: $('o-invisible').checked,
      emoji: $('o-emoji').checked,
      allCaps: $('o-caps').checked,
    };
    if (normalize) {
      if (n.max < n.min) n.max = n.min;
      if (String(n.min) !== $('o-min').value) $('o-min').value = n.min;
      if (String(n.max) !== $('o-max').value) $('o-max').value = n.max;
    }
    state.strOpts = n;
    syncStringsOwn();
  };
  ['o-min', 'o-max'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.oninput = () => readOpts(false);
    el.onchange = () => readOpts(true);
    el.onblur = () => readOpts(true);
  });
  ['o-caps', 'o-upper', 'o-lower', 'o-digits', 'o-special', 'o-invisible', 'o-emoji'].forEach((id) => {
    const el = $(id);
    if (el) el.onchange = () => readOpts(true);
  });
}

function renderRefs(q) {
  const rows = REGIONS.filter((r) => !q || r.name.toLowerCase().includes(q) || r.code.includes(q));
  $('list').innerHTML = `<div class="muted small" style="margin:6px 0 4px">
      Клик по иконке копирует код региона. Найдено: ${rows.length} из ${REGIONS.length}
    </div>` +
    (rows.length
      ? rows.map((r) => `<div class="ref-row">
          <span class="ref-code">${r.code}</span>
          ${copyButton(r.code)}
          <span class="ref-name">${escapeHtml(r.name)}</span>
          <span class="ref-okato">ОКАТО ${escapeHtml(r.okato)}</span>
        </div>`).join('')
      : `<div class="empty">Ничего не найдено по «${escapeHtml(state.search)}»`);

  $('list').insertAdjacentHTML('afterbegin', state.adding ? entryFormHtml(null) : '');
  $('list').insertAdjacentHTML('beforeend', userRowsHtml(q));
  bindCopy();
  bindUserRowActions();
  bindCopy();
}

function bindCopy() {
  document.querySelectorAll('#list [data-copy]').forEach((el) => {
    el.onclick = () => copy(el.dataset.copy, el);
  });
}

function bindOpen() {
  document.querySelectorAll('#list [data-open]').forEach((el) => {
    el.onclick = () => openDetail(el.dataset.open);
  });
}

// ── Вторая форма ───────────────────────────────────────────────────────────
function openDetail(id) {
  state.detail = id;
  $('browse').hidden = true;
  $('detail').hidden = false;
  if (id === '__string') renderStringDetail();
  else renderEntityDetail(id);
}

const KIND_SECTIONS = [
  { kind: 'invalid', title: 'Невалидные значения', note: 'должны быть отклонены — приняли = дефект' },
  { kind: 'edge', title: 'Граничные и подозрительные', note: 'формат верный, значение спорное: проверяем, как обработает' },
  { kind: 'format', title: 'Другая запись того же значения', note: 'проверка маски и нормализации, НЕ ошибка' },
];

function drawBreaks(root, breaks) {
  root.innerHTML = KIND_SECTIONS.map((sec) => {
    const arr = breaks.filter((b) => (b.kind || 'invalid') === sec.kind);
    if (!arr.length) return '';
    const groups = {};
    for (const b of arr) (groups[b.group] ||= []).push(b);
    return `<div class="kind-block">
      <div class="kind-title">${escapeHtml(sec.title)}</div>
      <div class="kind-note">${escapeHtml(sec.note)}</div>
      ${Object.entries(groups).map(([g, list]) => `<div class="group-title">${escapeHtml(g)}</div>` +
      list.map((b) => `<div class="brk ${b.main ? 'main' : ''}">
            <div class="brk-body">
              <div class="brk-label">${escapeHtml(b.label)}</div>
              <div class="brk-line">
                <span class="brk-value" title="${escapeHtml(visibleText(b.value))}">${escapeHtml(shortText(b.value, 90))}</span>
                ${copyButton(b.value)}
              </div>
            </div>
          </div>`).join('')).join('')}
    </div>`;
  }).join('');

  root.querySelectorAll('[data-copy]').forEach((el) => {
    el.onclick = () => copy(el.dataset.copy, el);
  });
  $('copy-all').onclick = () =>
    copy(breaks.map((b) => `${b.kind}\t${b.group}\t${b.label}\t${b.value}`).join('\n'));
}

function renderEntityDetail(id) {
  const e = ENTITY_BY_ID[id];
  const v = getEntityValue(id);
  $('detail-title').textContent = e.title;

  $('valid-hint').textContent = 'формат: ' + (e.hint || '');
  $('valid-value').textContent = visibleText(v.value);
  $('valid-copy').onclick = (ev) => copy(v.value, ev.currentTarget);
  $('valid-extra').innerHTML = v.extra && v.extra.bik
    ? `Сгенерирован в паре с БИК <code>${escapeHtml(v.extra.bik)}</code> — контрольный разряд сходится только с этим БИК.`
    : '';

  $('regen').onclick = () => { genEntity(id); renderEntityDetail(id); };

  const input = $('check-input');
  input.value = '';
  input.placeholder = 'Вставьте значение: ' + (e.hint || '');
  $('check-result').innerHTML = '';
  input.oninput = () => {
    const s = input.value;
    const res = $('check-result');
    if (!s) { res.innerHTML = ''; res.className = 'verdict'; return; }
    let issues;
    try { issues = e.validate(s, state.values[id]?.extra); } catch (err) { issues = ['ошибка проверки: ' + err.message]; }
    if (!issues || !issues.length) {
      res.className = 'verdict ok';
      res.innerHTML = '<div>✓ Валидно</div>';
    } else {
      res.className = 'verdict bad';
      res.innerHTML = issues.map((i) => `<div>✗ ${escapeHtml(i)}</div>`).join('');
    }
  };

  drawBreaks($('breaks'), e.breaks(v.value));
}

function renderStringDetail() {
  const kind = state.tab;
  const meta = SETS[kind];
  $('detail-title').textContent = meta.title + ' — генератор строки';

  const cur = randomString(kind, state.strOpts);
  $('valid-value').textContent = visibleText(cur);
  $('valid-hint').textContent = `длина ${state.strOpts.min}–${state.strOpts.max}`;
  $('valid-extra').innerHTML = '';
  $('valid-copy').onclick = (ev) => copy(cur, ev.currentTarget);

  $('regen').onclick = () => {
    const n = randomString(kind, state.strOpts);
    $('valid-value').textContent = visibleText(n);
    $('valid-copy').onclick = (ev) => copy(n, ev.currentTarget);
    drawStringBreaks(n);
  };

  $('check-input').value = '';
  $('check-input').placeholder = 'Вставьте строку — покажу длину и подозрительные символы';
  $('check-input').oninput = () => {
    const s = $('check-input').value;
    const res = $('check-result');
    if (!s) { res.innerHTML = ''; res.className = 'verdict'; return; }
    const probs = [];
    if (s !== s.trim()) probs.push('пробельные символы по краям');
    if (/\s/.test(s.trim())) probs.push('пробелы внутри');
    if (/[\u200B\u00A0\uFEFF\u00AD\u200E]/.test(s)) probs.push('невидимые символы (ZWSP/NBSP/BOM/SHY/LRM)');
    if (/[a-z]/i.test(s) && /[а-яё]/i.test(s)) probs.push('смешаны латиница и кириллица');
    if (/[<>]/.test(s)) probs.push('символы разметки < >');
    if (/&[a-z]+;|&#\d+;/i.test(s)) probs.push('HTML-сущности (риск двойного экранирования)');
    res.className = 'verdict ' + (probs.length ? 'bad' : 'ok');
    res.innerHTML = `<div>Длина: ${s.length}</div>` +
      (probs.length ? probs.map((p) => `<div>✗ ${escapeHtml(p)}</div>`).join('') : '<div>✓ подозрительных символов не нашёл</div>');
  };

  function drawStringBreaks(value) {
    const b = stringBreaks(kind, state.strOpts, value).map((x) => ({ ...x, kind: 'invalid' }));
    const groups = {};
    for (const x of b) (groups[x.group] ||= []).push(x);
    $('breaks').innerHTML = Object.entries(groups)
      .map(([g, arr]) => `<div class="group-title">${escapeHtml(g)}</div>` +
        arr.map((x) => `<div class="brk ${x.main ? 'main' : ''}">
          <div class="brk-body">
            <div class="brk-label">${escapeHtml(x.label)}</div>
            <div class="brk-value" title="${escapeHtml(visibleText(x.value))}">${escapeHtml(shortText(x.value, 90))}</div>
          </div>
          ${copyButton(x.value)}
        </div>`).join(''))
      .join('');
    $('breaks').querySelectorAll('[data-copy]').forEach((el) => {
      el.onclick = () => copy(el.dataset.copy, el);
    });
    $('copy-all').onclick = () => copy(b.map((x) => `${x.group} | ${x.label} | ${x.value}`).join('\n'));
  }
  drawStringBreaks(cur);
}

// ── Кнопка «+» ─────────────────────────────────────────────────────────────
function setupAddButton() {
  const btn = document.createElement('button');
  btn.id = 'add-btn';
  btn.className = 'add-btn';
  btn.title = 'Добавить свою запись';
  btn.textContent = '+';
  btn.onclick = () => {
    state.editingId = null;
    state.adding = !state.adding;
    renderList();
    const f = $('ef-name');
    if (f) {
      f.scrollIntoView({ block: 'center' });
      f.focus({ preventScroll: true });
    }
  };
  $('searchbar').appendChild(btn);
}

// ── Регистр и тема ─────────────────────────────────────────────────────────
$('upcase').onclick = () => {
  const input = $('check-input');
  const v = input.value;
  if (!v) { toast('Сначала вставьте значение'); return; }
  const up = v.toUpperCase();
  if (up === v) { toast('Уже в верхнем регистре'); return; }
  input.value = up;
  input.dispatchEvent(new Event('input'));
  toast('Все символы переведены в верхний регистр');
};

$('check-copy').onclick = (ev) => {
  const v = $('check-input').value;
  if (!v) { toast('Поле пустое — нечего копировать'); return; }
  copy(v, ev.currentTarget);
};

const THEME_KEY = 'td_theme';
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
let themePref = null; // null — как в системе

const currentTheme = () => themePref || (darkQuery.matches ? 'dark' : 'light');

function applyTheme() {
  const t = currentTheme();
  const root = document.documentElement;
  root.setAttribute('data-theme', t);
  root.style.colorScheme = t;
  const btn = $('theme');
  const on = t === 'dark';
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', String(on));
  btn.title = on ? 'Светлая тема' : 'Тёмная тема';
}

async function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch { /* нет доступа */ }
  const hasChrome = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  if (!saved && hasChrome) {
    try { saved = (await chrome.storage.local.get(THEME_KEY))[THEME_KEY] || null; } catch { /* нет доступа */ }
  }
  if (saved === 'dark' || saved === 'light') themePref = saved;
  applyTheme();

  $('theme').onclick = () => {
    themePref = currentTheme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, themePref); } catch { /* нет доступа */ }
    if (hasChrome) chrome.storage.local.set({ [THEME_KEY]: themePref });
    applyTheme();
    toast(themePref === 'dark' ? 'Тёмная тема включена' : 'Тёмная тема выключена');
  };

  darkQuery.addEventListener('change', () => { if (!themePref) applyTheme(); });
}

const IN_WINDOW = typeof location !== 'undefined' && /[?&]win=1/.test(location.search);

function dockBounds(side, width = 420) {
  const sw = (window.screen && window.screen.availWidth) || 1920;
  const sh = (window.screen && window.screen.availHeight) || 900;
  return {
    left: side === 'left' ? 0 : Math.max(0, sw - width),
    top: 0,
    width,
    height: Math.max(560, sh),
  };
}

function saveSidePref(side) {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ td_side: side });
    }
  } catch { /* превью без расширения */ }
}

// ── Сторона панели: слева / справа ─────────────────────────────────────────
const SIDE_KEY = 'td_side';
const sideApi = () => (typeof chrome !== 'undefined' && chrome.sidePanel) || null;

function paintSide(side) {
  document.documentElement.setAttribute('data-side', side);
  ['left', 'right'].forEach((name) => {
    const btn = $('side-' + name);
    if (!btn) return;
    const on = name === side;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.title = on
      ? `Панель уже ${name === 'left' ? 'слева' : 'справа'}`
      : `Переместить панель ${name === 'left' ? 'влево' : 'вправо'}`;
  });
}

async function initSide() {
  const api = sideApi();
  let side = null;
  // отдельное окно: сторону берём из сохранённого выбора, а не из закреплённой панели
  if (IN_WINDOW) {
    try { side = localStorage.getItem(SIDE_KEY); } catch { /* нет доступа */ }
  }
  if (api && api.getLayout && !side) {
    try { side = (await api.getLayout()).side; } catch { /* Chrome < 140 */ }
  }
  if (!side) {
    try { side = localStorage.getItem(SIDE_KEY); } catch { /* нет доступа */ }
  }
  if (side !== 'left' && side !== 'right') side = 'right';
  paintSide(side);

  const switchTo = async (want) => {
    paintSide(want);
    try { localStorage.setItem(SIDE_KEY, want); } catch { /* нет доступа */ }
    saveSidePref(want);

    const word = want === 'left' ? 'слева' : 'справа';
    const a = sideApi();

    // 1. Браузер умеет двигать закреплённую панель — двигаем её.
    if (a && typeof a.setLayout === 'function') {
      try {
        await a.setLayout({ side: want });
        toast(`Панель ${word}`);
        return;
      } catch { /* метод есть, но не сработал — идём дальше */ }
    }

    const ext = typeof chrome !== 'undefined' && chrome.windows && chrome.windows.create && chrome.windows.update ? chrome : null;

    // 2. Уже отдельным окном — переносим это окно к нужному краю экрана.
    if (IN_WINDOW && ext) {
      try {
        const me = await ext.windows.getCurrent();
        await ext.windows.update(me.id, dockBounds(want));
        toast(`Окно ${word}`);
        return;
      } catch { /* останется на месте */ }
    }

    // 3. Chrome не даёт расширению переставить свою панель.
    //    Открываем ту же панель отдельным окном у выбранного края экрана.
    if (ext && ext.windows.create) {
      try {
        const w = await ext.windows.create({
          url: chrome.runtime.getURL('sidepanel.html?win=1'),
          type: 'popup',
          focused: true,
        });
        await ext.windows.update(w.id, dockBounds(want));
        try { await a.close({}); } catch { /* панель останется открытой */ }
        toast(`Вынес в окно ${word}`);
        return;
      } catch (e) {
        console.warn('side window failed', e);
      }
    }

    // 4. Предпросмотр в обычной вкладке.
    toast(`Предпросмотр: панель ${word}`);
  };

  $('side-left').onclick = () => switchTo('left');
  $('side-right').onclick = () => switchTo('right');
}

// ── Инициализация ──────────────────────────────────────────────────────────
$('back').onclick = showList;
$('search').placeholder = SEARCH_HINTS[state.tab];
$('search').oninput = (e) => {
  state.search = e.target.value;
  if (state.detail) showList();
  else renderList();
};

(async function init() {
  initTheme();
  initSide();
  state.entries = await loadEntries();
  setupAddButton();
  document.querySelectorAll('.copy-btn').forEach((b) => { if (!b.innerHTML.trim()) b.innerHTML = COPY_ICON; });
  renderTabs();
  renderList();
})();