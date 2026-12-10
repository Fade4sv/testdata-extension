// Генератор строк: латиница / кириллица / смешанные.
import { rnd, pick, digits } from './utils.js';

const SETS = {
  latin: {
    title: 'Латиница',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  },
  cyrillic: {
    title: 'Кириллица',
    lower: 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя',
    upper: 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ',
  },
  mixed: {
    title: 'Смешанные данные',
    lower: 'abcdefghijklmnopqrstuvwxyzабвгдеёжзийклмнопрстуфхцчшщъыьэюя0123456789',
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZАБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ',
  },
};

export const SPECIAL = `!@#$%^&*()_+-=[]{};:'"\\|,.<>/?~\``;

export const INVISIBLE = [
  { title: 'Нулевой ширины (U+200B)', ch: '\u200B' },
  { title: 'Неразрывный пробел (U+00A0)', ch: '\u00A0' },
  { title: 'Мягкий перенос (U+00AD)', ch: '\u00AD' },
  { title: 'Левый-правый маркер (U+200E)', ch: '\u200E' },
  { title: 'BOM (U+FEFF)', ch: '\uFEFF' },
  { title: 'Табуляция', ch: '\t' },
];

export function alphabetOf(kind, opts = {}) {
  const base = SETS[kind] || SETS.latin;
  let a = (opts.upper ? base.upper : '') + (opts.lower !== false ? base.lower : '');
  if (opts.digits) a += digits(1) ? '' : ''; // заполняется ниже
  if (opts.digits) a += '0123456789';
  if (opts.special) a += SPECIAL;
  return a || base.lower;
}

export function randomString(kind, opts = {}) {
  const min = Math.max(0, opts.min ?? 8);
  const max = Math.max(min, opts.max ?? min);
  const len = min + rnd(max - min + 1);
  let a = '';
  const base = SETS[kind] || SETS.latin;
  if (opts.upper) a += base.upper;
  if (opts.lower !== false) a += base.lower;
  if (opts.digits) a += '0123456789';
  if (opts.special) a += SPECIAL;
  if (!a) a = base.lower;
  let out = '';
  for (let i = 0; i < len; i++) out += a[rnd(a.length)];
  if (opts.invisible) {
    const inv = pick(INVISIBLE).ch;
    const at = rnd(out.length + 1);
    out = out.slice(0, at) + inv + out.slice(at);
  }
  if (opts.emoji) out += pick(['😀', '👍', '🇷🇺', 'λ', '͏']);
    if (opts.allCaps) out = out.toUpperCase();
    return out;
}

// Набор «ломальщиков» для произвольной строки.
export function stringBreaks(kind, opts, value) {
  const min = Math.max(1, opts.min ?? 8);
  const max = Math.max(min, opts.max ?? min);
  const at = (n) => randomString(kind, { ...opts, min: n, max: n, invisible: false });
  const b = [
    { label: `ровно ${min} символов (нижняя граница)`, value: at(min), group: 'Границы' },
    { label: `на 1 меньше нижней границы (${min - 1})`, value: at(Math.max(0, min - 1)), group: 'Границы', main: true },
    { label: `ровно ${max} символов (верхняя граница)`, value: at(max), group: 'Границы' },
    { label: `на 1 больше верхней границы (${max + 1})`, value: at(max + 1), group: 'Границы', main: true },
    { label: 'пустая строка', value: '', group: 'Границы' },
    { label: 'только пробелы', value: '    ', group: 'Пробелы' },
    { label: 'пробел в начале', value: ' ' + value, group: 'Пробелы' },
    { label: 'пробел в конце', value: value + ' ', group: 'Пробелы' },
    { label: 'двойной пробел внутри', value: value.slice(0, 2) + '  ' + value.slice(2), group: 'Пробелы' },
    { label: 'неразрывный пробел в начале', value: '\u00A0' + value, group: 'Пробелы' },
    { label: 'нулевой ширины внутри', value: value.slice(0, 2) + '\u200B' + value.slice(2), group: 'Невидимые' },
    { label: 'табуляция внутри', value: value.slice(0, 2) + '\t' + value.slice(2), group: 'Невидимые' },
    { label: 'BOM в начале', value: '\uFEFF' + value, group: 'Невидимые' },
    { label: 'спецсимволы', value: pick(['<script>alert(1)</script>', "' OR 1=1 --", '<b>x</b>', 'a<b>c</b>', '../../../etc/passwd']), group: 'Инъекции' },
    { label: 'XSS-вектор', value: `<img src=x onerror=alert(1)>`, group: 'Инъекции' },
    { label: 'HTML-теги', value: '<div>текст</div>', group: 'Инъекции' },
    { label: 'эмодзи', value: value + '😀', group: 'Юникод' },
    { label: 'RTL-текст', value: '\u202E' + value, group: 'Юникод' },
    { label: 'один длинный символ ×3 длины', value: (value[0] || 'a').repeat((max + 1) * 3), group: 'Юникод' },
  ];
  if (kind === 'latin' || kind === 'mixed') {
    b.push({ label: 'кириллица вместо латиницы', value: value.replace(/[a-z]/i, (c) => 'аАеЕоОрРсСхХ'['aAeEoOpPcCxX'.indexOf(c)] || c), group: 'Подмена алфавита' });
  }
  if (kind === 'cyrillic') {
    b.push({ label: 'латиница вместо кириллицы', value: value.replace(/[а-яё]/i, (c) => 'aAeEoOpPcCxX'['аАеЕоОрРсСхХ'.indexOf(c)] || c), group: 'Подмена алфавита' });
  }
  return b.filter((x) => x.value !== value);
}

// Генератор цифровой строки: длина, разделители, ведущие нули, буквы-подмешки.
const SEPARATORS = {
  none: { title: 'без разделителей', every: 0, ch: '' },
  space3: { title: 'пробел каждые 3', every: 3, ch: ' ' },
  space4: { title: 'пробел каждые 4', every: 4, ch: ' ' },
  dash4: { title: 'дефис каждые 4', every: 4, ch: '-' },
  dot3: { title: 'точка каждые 3', every: 3, ch: '.' },
  colon3: { title: 'двоеточие каждые 3', every: 3, ch: ':' },
};

export const SEPARATOR_LIST = Object.entries(SEPARATORS).map(([id, v]) => ({ id, ...v }));

export function randomDigitsString(opts = {}) {
  const min = Math.max(0, opts.min ?? 11);
  const max = Math.max(min, opts.max ?? min);
  const len = min + rnd(max - min + 1);
  const letters = opts.letters ? 'ABEKMHOPCTYX' : '';
  let digitsOnly = '';
  for (let i = 0; i < len; i++) {
    if (letters && rnd(10) === 0) digitsOnly += letters[rnd(letters.length)];
    else digitsOnly += String(rnd(10));
  }
  if (!opts.leadingZeros && len > 0 && digitsOnly[0] === '0') {
    digitsOnly = String(1 + rnd(9)) + digitsOnly.slice(1);
  }
  const sep = SEPARATORS[opts.sep] || SEPARATORS.none;
  if (!sep.every) return digitsOnly;
  let out = '';
  let n = 0;
  for (const ch of digitsOnly) {
    if (n && n % sep.every === 0) out += sep.ch;
    out += ch;
    n++;
  }
  return out;
}

// Наборы готовых строк: то, что чаще всего нужно вставить в поле руками.
export function stringPresets(kind) {
  const at = (n, extra = {}) => randomString(kind, { min: n, max: n, lower: true, ...extra });
  return [
    { title: 'Обычная строка', group: 'Базовое', value: at(8) },
    { title: 'Длинная строка (255 символов)', group: 'Базовое', value: at(255) },
    { title: 'Очень длинная строка (1000)', group: 'Базовое', value: at(1000) },
    { title: 'Из одного символа', group: 'Базовое', value: at(1) },
    { title: 'Пустая строка', group: 'Границы', value: '' },
    { title: 'Только пробелы', group: 'Границы', value: '     ' },
    { title: 'Пробел в начале', group: 'Границы', value: ' ' + at(7) },
    { title: 'Пробел в конце', group: 'Границы', value: at(7) + ' ' },
    { title: 'Неразрывный пробел', group: 'Невидимые', value: '\u00A0' + at(7) },
    { title: 'Нулевой ширины (U+200B)', group: 'Невидимые', value: at(3) + '\u200B' + at(4) },
    { title: 'BOM в начале', group: 'Невидимые', value: '\uFEFF' + at(7) },
    { title: 'Мягкий перенос (U+00AD)', group: 'Невидимые', value: at(3) + '\u00AD' + at(4) },
    { title: 'Табуляция внутри', group: 'Невидимые', value: at(3) + '\t' + at(4) },
    { title: 'Эмодзи', group: 'Юникод', value: at(3) + '😀' },
    { title: 'RTL-переопределение', group: 'Юникод', value: '\u202E' + at(7) },
    { title: 'Комбинирующие диакритики', group: 'Юникод', value: 'e\u0301\u0302\u0303' + at(4) },
    { title: 'XSS: <script>', group: 'Инъекции', value: '<script>alert(1)</script>' },
    { title: 'XSS: onerror', group: 'Инъекции', value: '<img src=x onerror=alert(1)>' },
    { title: 'SQL-инъекция', group: 'Инъекции', value: "' OR 1=1 --" },
    { title: 'Path traversal', group: 'Инъекции', value: '../../../etc/passwd' },
    { title: 'HTML-теги', group: 'Инъекции', value: '<b>' + at(5) + '</b>' },
    { title: 'Спецсимволы', group: 'Наборы', value: '@#$%^&*()_+-=[]{}' },
    { title: 'Цифры', group: 'Наборы', value: '0123456789' },
    { title: 'Заглавные', group: 'Наборы', value: (SETS[kind] || SETS.latin).upper.slice(0, 10) },
  ];
}

export { SETS };