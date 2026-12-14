// Каталог сущностей. Один объект = одна строка в списке + её вторая форма.
// UI ничего не знает о конкретных сущностях: список, валидатор и блоки вариантов
// целиком выводятся из этого файла. Новая сущность = новый объект здесь.
//
// Виды вариантов (kind):
//   invalid — обязан не пройти проверку формата/длины/контрольной суммы;
//   edge    — формат верный, но значение граничное/подозрительное (нули, девятки, пробелы,
//             чужой тип) — ловится ли оно, зависит от фронта и бэкенда, это и проверяем;
//   format  — та же сущность в другой записи (без разделителей, точки, скобки) — для проверки
//             маски и нормализации, НЕ является невалидным значением.

import {
  digits, digitsNz, format, pick, onlyDigits,
  snilsCheckDigit, snilsValid, innFizikValid, innYurikValid,
  ogrnValid, ogrnipValid, rsValid, rsBikSupported,
} from './utils.js';

const RS_W = [7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1];
import { REGIONS } from '../regions.js';

const MO_CODE = '50';
const REGION_CODES = REGIONS.map((r) => r.code);

// ── Общие билдеры вариантов ─────────────────────────────────────────────────
const LATIN_TWIN = { '0': 'O', '1': 'I', '3': 'З', '5': 'S', '6': 'G', '8': 'B' };
const CYR_TWIN = { '0': 'О', '3': 'З', '5': 'Б', '6': 'б', '8': 'В' };

function twin(str, map) {
  for (let i = str.length - 1; i >= 0; i--) {
    if (map[str[i]]) return str.slice(0, i) + map[str[i]] + str.slice(i + 1);
  }
  return null;
}

// Делает неверной последнюю цифру — для контрольных сумм при верной длине.
function spoilLast(d) {
  return d.slice(0, -1) + String((+d[d.length - 1] + 1) % 10);
}

// Базовый набор: длина, алфавит, пробелы, границы. Для цифровых сущностей.
function baseBreaks(d, { len, group = 'Общее' } = {}) {
  const n = len || d.length;
  return [
    { kind: 'invalid', group: 'Длина', label: 'на 1 цифру меньше', value: d.slice(0, n - 1) },
    { kind: 'invalid', group: 'Длина', label: 'на 1 цифру больше', value: d + '7' },
    { kind: 'invalid', group: 'Длина', label: 'на 2 цифры меньше', value: d.slice(0, n - 2) },
    { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
    { kind: 'invalid', group: 'Алфавит', label: 'латинская буква вместо цифры', value: twin(d, LATIN_TWIN) },
    { kind: 'invalid', group: 'Алфавит', label: 'кириллическая буква вместо цифры', value: twin(d, CYR_TWIN) },
    { kind: 'invalid', group: 'Разделители', label: 'дефис в середине значения', value: d.slice(0, 2) + '-' + d.slice(2) },
    { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + d },
    { kind: 'edge', group: 'Пробелы', label: 'пробел в конце', value: d + ' ' },
    { kind: 'edge', group: 'Пробелы', label: 'двойной пробел в начале', value: '  ' + d },
    { kind: 'edge', group: 'Пробелы', label: 'пробел в середине значения', value: d.slice(0, 3) + ' ' + d.slice(3) },
    { kind: 'edge', group: 'Пробелы', label: 'неразрывный пробел в начале (U+00A0)', value: '\u00A0' + d },
    { kind: 'edge', group: 'Пробелы', label: 'невидимый символ U+200B внутри', value: d.slice(0, 3) + '\u200B' + d.slice(3) },
    { kind: 'edge', group: 'Границы', label: 'все нули', value: '0'.repeat(n) },
    { kind: 'edge', group: 'Границы', label: 'все девятки', value: '9'.repeat(n) },
    { kind: 'edge', group: 'Границы', label: 'ведущий ноль', value: '0' + d.slice(0, n - 1) },
  ].filter((b) => b.value !== null && b.value !== d);
}

const rndRegion = () => pick(REGION_CODES.filter((c) => c !== '98'));

// ── Сущности ───────────────────────────────────────────────────────────────
export const ENTITIES = [
  {
    id: 'phone',
    tab: 'numbers',
    title: 'Номер телефона',
    hint: '+7 555 555-55-55',
    gen: () => '+7 ' + digitsNz(3) + ' ' + digits(3) + '-' + digits(2) + '-' + digits(2),
    validate(s) {
      const raw = String(s);
      const d = onlyDigits(raw);
      const issues = [];
      if (!raw.trim()) return ['пустое значение'];
      if (d.length !== 11) issues.push(`цифр ${d.length}, а нужно 11`);
      if (d.length && !/^[78]/.test(d)) issues.push('не начинается с 7 или 8');
      return issues;
    },
    breaks(v) {
      const d = onlyDigits(v);
      return [
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру меньше', value: v.replace(/\d$/, '') },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру больше', value: v + '9' },
        { kind: 'invalid', group: 'Длина', label: 'только 10 цифр, без кода страны — главный кейс', value: d.slice(1), main: true },
        { kind: 'invalid', group: 'Формат', label: 'код страны 9 вместо 7', value: '+9' + v.slice(2) },
        { kind: 'invalid', group: 'Алфавит', label: 'латинская буква вместо цифры', value: twin(d, LATIN_TWIN) },
        { kind: 'invalid', group: 'Алфавит', label: 'кириллическая буква вместо цифры', value: twin(d, CYR_TWIN) },
        { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
        { kind: 'edge', group: 'Границы', label: 'все нули после кода страны', value: '+7 000 000-00-00' },
        { kind: 'edge', group: 'Границы', label: 'все девятки', value: '+7 999 999-99-99' },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
        { kind: 'edge', group: 'Пробелы', label: 'двойной пробел после кода', value: v.replace(' ', '  ') },
        { kind: 'edge', group: 'Пробелы', label: 'неразрывные пробелы', value: v.replace(/ /g, '\u00A0') },
        { kind: 'edge', group: 'Пробелы', label: 'невидимый символ U+200B внутри', value: v.slice(0, 3) + '\u200B' + v.slice(3) },
        { kind: 'format', group: 'Другая запись', label: 'слитно, без разделителей', value: d },
        { kind: 'format', group: 'Другая запись', label: 'код в скобках', value: '+7 (' + v.slice(3, 6) + ') ' + v.slice(7) },
        { kind: 'format', group: 'Другая запись', label: 'начинается с 8', value: '8' + d.slice(1) },
        { kind: 'format', group: 'Другая запись', label: 'разделители через пробел', value: '+7 ' + d.slice(1, 4) + ' ' + d.slice(4, 7) + ' ' + d.slice(7, 9) + ' ' + d.slice(9) },
      ].filter((b) => b.value !== null && b.value !== v);
    },
  },

  {
    id: 'snils',
    tab: 'numbers',
    title: 'СНИЛС',
    hint: '112-233-445 95',
    gen() {
      const first9 = digitsNz(9);
      return format('###-###-### ##', first9 + String(snilsCheckDigit(first9)).padStart(2, '0'));
    },
    validate(s) {
      const raw = String(s);
      if (!raw.trim()) return ['пустое значение'];
      const d = onlyDigits(raw);
      const issues = [];
      if (d.length !== 11) issues.push(`цифр ${d.length}, а нужно 11`);
      else if (!snilsValid(d)) issues.push('контрольная сумма не сходится');
      return issues;
    },
    breaks(v) {
      const d = onlyDigits(v);
      const checkOk = String(((+v.slice(-2) + 1) % 100)).padStart(2, '0');
      return [
        {
          kind: 'invalid', group: 'Контрольная сумма',
          label: 'контрольное число битое при верной длине — главный кейс',
          value: v.slice(0, -2) + checkOk, main: true,
        },
        ...[
          { kind: 'invalid', group: 'Длина', label: 'на 1 цифру меньше', value: v.slice(0, -1) },
          { kind: 'invalid', group: 'Длина', label: 'на 1 цифру больше', value: v + '7' },
          { kind: 'invalid', group: 'Длина', label: 'без последней группы', value: v.slice(0, 11) },
          { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
          { kind: 'invalid', group: 'Алфавит', label: 'латинская S вместо 5', value: twin(d, LATIN_TWIN) },
          { kind: 'invalid', group: 'Алфавит', label: 'кириллическая О вместо 0', value: twin(d, CYR_TWIN) },
          { kind: 'format', group: 'Другая запись', label: 'дефис вместо пробела перед контрольным числом', value: v.replace(' ', '-') },
          { kind: 'invalid', group: 'Границы', label: 'все нули', value: '000-000-000 00' },
          { kind: 'invalid', group: 'Границы', label: 'все девятки', value: '999-999-999 99' },
          { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
          { kind: 'edge', group: 'Пробелы', label: 'двойной пробел перед контрольным числом', value: v.replace(' ', '  ') },
          { kind: 'edge', group: 'Пробелы', label: 'неразрывные дефисы', value: v.replace(/-/g, '\u2011') },
          { kind: 'edge', group: 'Пробелы', label: 'невидимый символ U+200B', value: v.slice(0, 3) + '\u200B' + v.slice(3) },
          { kind: 'format', group: 'Другая запись', label: 'без разделителей', value: d },
          { kind: 'format', group: 'Другая запись', label: 'разделители через точку', value: format('###.###.### ##', d) },
          { kind: 'format', group: 'Другая запись', label: 'разделители через пробел', value: format('### ### ### ##', d) },
        ],
      ].filter((b) => b.value !== null && b.value !== v);
    },
  },

  {
    id: 'inn_fl',
    tab: 'numbers',
    title: 'ИНН физлица',
    hint: '12 цифр',
    gen() {
      const W1 = [7, 2, 4, 10, 3, 5, 9, 4, 6, 8];
      const W2 = [3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8];
      const c = (str, w) => (str.split('').reduce((a, ch, i) => a + +ch * w[i], 0) % 11) % 10;
      let s = digitsNz(10);
      s += c(s, W1);
      s += c(s, W2);
      return s;
    },
    validate(s) {
      const raw = String(s);
      if (!raw.trim()) return ['пустое значение'];
      const d = onlyDigits(raw);
      const issues = [];
      if (d.length !== 12) issues.push(`цифр ${d.length}, а нужно 12`);
      else if (!innFizikValid(d)) issues.push('контрольные разряды не сходятся');
      return issues;
    },
    breaks(v) {
      const d = onlyDigits(v);
      return [
        {
          kind: 'invalid', group: 'Контрольная сумма',
          label: 'контрольные разряды битые при верной длине — главный кейс',
          value: spoilLast(d), main: true,
        },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру меньше', value: d.slice(0, -1) },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру больше', value: d + '7' },
        { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
        { kind: 'invalid', group: 'Алфавит', label: 'латинская буква вместо цифры', value: twin(d, LATIN_TWIN) },
        { kind: 'invalid', group: 'Алфавит', label: 'кириллическая буква вместо цифры', value: twin(d, CYR_TWIN) },
        { kind: 'invalid', group: 'Другая сущность', label: 'ИНН юрлица (10 цифр) в поле физлица', value: d.slice(0, 10) },
        { kind: 'invalid', group: 'Границы', label: 'все нули', value: '0'.repeat(12) },
        { kind: 'invalid', group: 'Границы', label: 'все девятки', value: '9'.repeat(12) },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в середине', value: v.slice(0, 4) + ' ' + v.slice(4) },
        { kind: 'edge', group: 'Пробелы', label: 'невидимый символ U+200B', value: v.slice(0, 4) + '\u200B' + v.slice(4) },
        { kind: 'format', group: 'Другая запись', label: 'разбит пробелами по 3', value: v.replace(/(\d{3})/g, '$1 ').trim() },
      ].filter((b) => b.value !== null && b.value !== v);
    },
  },

  {
    id: 'inn_ul',
    tab: 'numbers',
    title: 'ИНН юрлица',
    hint: '10 цифр',
    gen() {
      const W = [2, 4, 10, 3, 5, 9, 4, 6, 8];
      const s = digitsNz(9);
      return s + (s.split('').reduce((a, c, i) => a + +c * W[i], 0) % 11) % 10;
    },
    validate(s) {
      const raw = String(s);
      if (!raw.trim()) return ['пустое значение'];
      const d = onlyDigits(raw);
      const issues = [];
      if (d.length !== 10) issues.push(`цифр ${d.length}, а нужно 10`);
      else if (!innYurikValid(d)) issues.push('контрольная цифра не сходится');
      return issues;
    },
    breaks(v) {
      const d = onlyDigits(v);
      return [
        {
          kind: 'invalid', group: 'Контрольная сумма',
          label: 'контрольная цифра битая при верной длине — главный кейс',
          value: spoilLast(d), main: true,
        },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру меньше', value: d.slice(0, -1) },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру больше', value: d + '7' },
        { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
        { kind: 'invalid', group: 'Алфавит', label: 'латинская буква вместо цифры', value: twin(d, LATIN_TWIN) },
        { kind: 'invalid', group: 'Алфавит', label: 'кириллическая буква вместо цифры', value: twin(d, CYR_TWIN) },
        { kind: 'invalid', group: 'Границы', label: 'все нули', value: '0'.repeat(10) },
        { kind: 'invalid', group: 'Границы', label: 'все девятки', value: '9'.repeat(10) },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в середине', value: v.slice(0, 4) + ' ' + v.slice(4) },
        { kind: 'format', group: 'Другая запись', label: 'разбит пробелами по 3', value: v.replace(/(\d{3})/g, '$1 ').trim() },
      ].filter((b) => b.value !== null && b.value !== v);
    },
  },

  {
    id: 'ogrn',
    tab: 'numbers',
    title: 'ОГРН',
    hint: '13 цифр',
    gen() {
      const body = pick(['1', '5']) + String(10 + Math.floor(Math.random() * 20)) + rndRegion()
        + digits(2) + digits(5);
      return body + String(Number(BigInt(body) % 11n) % 10);
    },
    validate(s) {
      const raw = String(s);
      if (!raw.trim()) return ['пустое значение'];
      const d = onlyDigits(raw);
      const issues = [];
      if (d.length !== 13) issues.push(`цифр ${d.length}, а нужно 13`);
      else if (!ogrnValid(d)) issues.push('контрольная цифра не сходится');
      if (d.length >= 5) {
        const region = d.slice(3, 5);
        if (!REGION_CODES.includes(region)) issues.push(`код региона ${region} не существует`);
      }
      return issues;
    },
    breaks(v) {
      const d = onlyDigits(v);
      return [
        {
          kind: 'invalid', group: 'Контрольная сумма',
          label: 'контрольная цифра битая при верной длине — главный кейс',
          value: spoilLast(d), main: true,
        },
        { kind: 'invalid', group: 'Логика', label: 'несуществующий код региона 98', value: d.slice(0, 3) + '98' + d.slice(5) },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру меньше', value: d.slice(0, -1) },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру больше', value: d + '7' },
        { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
        { kind: 'invalid', group: 'Алфавит', label: 'латинская буква вместо цифры', value: twin(d, LATIN_TWIN) },
        { kind: 'invalid', group: 'Другая сущность', label: 'ОГРНИП (15 цифр) вместо ОГРН', value: d + digits(2) },
        { kind: 'invalid', group: 'Границы', label: 'все нули', value: '0'.repeat(13) },
        { kind: 'invalid', group: 'Границы', label: 'все девятки', value: '9'.repeat(13) },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в середине', value: v.slice(0, 6) + ' ' + v.slice(6) },
      ].filter((b) => b.value !== null && b.value !== v);
    },
  },

  {
    id: 'ogrnip',
    tab: 'numbers',
    title: 'ОГРНИП',
    hint: '15 цифр',
    gen() {
      const body = '3' + String(10 + Math.floor(Math.random() * 20)) + rndRegion()
        + digits(2) + digits(7);
      return body + String(Number(BigInt(body) % 13n) % 10);
    },
    validate(s) {
      const raw = String(s);
      if (!raw.trim()) return ['пустое значение'];
      const d = onlyDigits(raw);
      const issues = [];
      if (d.length !== 15) issues.push(`цифр ${d.length}, а нужно 15`);
      else if (!ogrnipValid(d)) issues.push('контрольная цифра не сходится');
      if (d.length === 15 && d[0] !== '3') issues.push('первая цифра не 3 — это признак ИП');
      if (d.length >= 5) {
        const region = d.slice(3, 5);
        if (!REGION_CODES.includes(region)) issues.push(`код региона ${region} не существует`);
      }
      return issues;
    },
    breaks(v) {
      const d = onlyDigits(v);
      return [
        {
          kind: 'invalid', group: 'Контрольная сумма',
          label: 'контрольная цифра битая при верной длине — главный кейс',
          value: spoilLast(d), main: true,
        },
        { kind: 'invalid', group: 'Логика', label: 'первая цифра 1 вместо 3', value: '1' + d.slice(1) },
        { kind: 'invalid', group: 'Логика', label: 'несуществующий код региона 98', value: d.slice(0, 3) + '98' + d.slice(5) },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру меньше', value: d.slice(0, -1) },
        { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
        { kind: 'invalid', group: 'Алфавит', label: 'кириллическая буква вместо цифры', value: twin(d, CYR_TWIN) },
        { kind: 'invalid', group: 'Другая сущность', label: 'ОГРН (13 цифр) вместо ОГРНИП', value: d.slice(0, 13) },
        { kind: 'invalid', group: 'Структура', label: 'вторая цифра 9 (год регистрации вне 03–22)', value: d.slice(0, 1) + '9' + d.slice(2) },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру больше', value: d + '7' },
        { kind: 'invalid', group: 'Алфавит', label: 'латинская буква вместо цифры', value: twin(d, LATIN_TWIN) },
        { kind: 'invalid', group: 'Границы', label: 'все нули', value: '0'.repeat(15) },
        { kind: 'invalid', group: 'Границы', label: 'все девятки', value: '9'.repeat(15) },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в середине', value: v.slice(0, 6) + ' ' + v.slice(6) },
      ].filter((b) => b.value !== null && b.value !== v);
    },
  },

  {
    id: 'kpp',
    tab: 'numbers',
    title: 'КПП',
    hint: '9 цифр: 5020 01 001',
    gen: () => rndRegion() + '20' + '01' + digits(3),
    validate(s) {
      const raw = String(s);
      if (!raw.trim()) return ['пустое значение'];
      const d = onlyDigits(raw);
      const issues = [];
      if (d.length !== 9) issues.push(`цифр ${d.length}, а нужно 9`);
      if (d.length === 9 && d.slice(4, 6) === '00') issues.push('код причины постановки не может быть 00');
      if (d.length >= 2 && !REGION_CODES.includes(d.slice(0, 2))) issues.push(`код региона ${d.slice(0, 2)} не существует`);
      return issues;
    },
    breaks(v) {
      const d = onlyDigits(v);
      return [
        { kind: 'invalid', group: 'Логика', label: 'несуществующий код региона 98', value: '98' + d.slice(2), main: true },
        { kind: 'invalid', group: 'Логика', label: 'код причины 00', value: d.slice(0, 4) + '00' + d.slice(6), main: true },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру меньше', value: d.slice(0, -1) },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру больше', value: d + '7' },
        { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
        { kind: 'invalid', group: 'Алфавит', label: 'латинская буква вместо цифры', value: twin(d, LATIN_TWIN) },
        { kind: 'invalid', group: 'Другая сущность', label: 'ИНН (10 цифр) вместо КПП', value: d + '1' },
        { kind: 'edge', group: 'Границы', label: 'все нули', value: '0'.repeat(9) },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
        { kind: 'format', group: 'Другая запись', label: 'в принятой записи 5020 01 001', value: v.slice(0, 4) + ' ' + v.slice(4, 6) + ' ' + v.slice(6) },
      ].filter((b) => b.value !== null && b.value !== v);
    },
  },

  {
    id: 'bik',
    tab: 'numbers',
    title: 'БИК банка',
    hint: '9 цифр, 044 525 004',
    gen: () => pick(['044', '045', '046']) + digits(6),
    validate(s) {
      const raw = String(s);
      if (!raw.trim()) return ['пустое значение'];
      const d = onlyDigits(raw);
      const issues = [];
      if (d.length !== 9) issues.push(`цифр ${d.length}, а нужно 9`);
      if (d.length === 9 && !/^04/.test(d)) issues.push('первые две цифры должны быть 04 — код региона РКЦ');
      return issues;
    },
    breaks(v) {
      const d = onlyDigits(v);
      return [
        { kind: 'invalid', group: 'Логика', label: 'несуществующий регион 99', value: '99' + d.slice(2), main: true },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру меньше', value: d.slice(0, -1) },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру больше', value: d + '7' },
        { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
        { kind: 'invalid', group: 'Алфавит', label: 'латинская буква вместо цифры', value: twin(d, LATIN_TWIN) },
        { kind: 'invalid', group: 'Другая сущность', label: 'КПП или ИНН (10 цифр) вместо БИК', value: d + '1' },
        { kind: 'edge', group: 'Границы', label: 'все нули', value: '0'.repeat(9) },
        { kind: 'edge', group: 'Границы', label: 'все девятки', value: '9'.repeat(9) },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в середине', value: v.slice(0, 4) + ' ' + v.slice(4) },
        { kind: 'format', group: 'Другая запись', label: 'в записи 044 525 004', value: v.slice(0, 3) + ' ' + v.slice(3, 6) + ' ' + v.slice(6) },
      ].filter((b) => b.value !== null && b.value !== v);
    },
  },

  {
    id: 'rs',
    tab: 'numbers',
    title: 'Расчётный счёт',
    hint: '20 цифр, валиден только в паре с БИК',
    gen() {
      // БИК банка (не РКЦ): 5-6 разряды не 00 — иначе правило расчёта другое.
      let bik = '04' + digits(7);
      if (bik.slice(4, 6) === '00') bik = bik.slice(0, 4) + '11' + bik.slice(6);
      const prefix = bik.slice(6, 9);
      const head = digitsNz(8) + digits(12);
      for (let k = 0; k < 10; k++) {
        const rs = head.slice(0, 8) + k + head.slice(9);
        const test = (prefix + rs).split('').map(Number);
        if (test.reduce((a, c, i) => a + c * RS_W[i], 0) % 10 === 0) return { value: rs, bik };
      }
      return { value: digitsNz(20), bik };
    },
    paired: 'bik',
    validate(s, extra) {
      const raw = String(s);
      if (!raw.trim()) return ['пустое значение'];
      const d = onlyDigits(raw);
      const issues = [];
      if (d.length !== 20) issues.push(`цифр ${d.length}, а нужно 20`);
      else if (extra && extra.bik && rsBikSupported(onlyDigits(extra.bik))) {
        if (!rsValid(d, onlyDigits(extra.bik))) issues.push('контрольный разряд не сходится с БИК');
      }
      return issues;
    },
    breaks(v) {
      const d = onlyDigits(v);
      return [
        {
          kind: 'invalid', group: 'Контрольная сумма',
          label: 'контрольный разряд (9-я цифра) битый при верной длине — главный кейс',
          value: d.slice(0, 8) + String((+d[8] + 1) % 10) + d.slice(9), main: true,
        },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру меньше', value: d.slice(0, -1) },
        { kind: 'invalid', group: 'Длина', label: 'на 1 цифру больше', value: d + '7' },
        { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
        { kind: 'invalid', group: 'Алфавит', label: 'латинская буква вместо цифры', value: twin(d, LATIN_TWIN) },
        { kind: 'invalid', group: 'Другая сущность', label: 'счёт из другого банка (не сходится с этим БИК)', value: '4' + d.slice(1), main: true },
        { kind: 'invalid', group: 'Границы', label: 'все нули', value: '0'.repeat(20) },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в середине', value: v.slice(0, 5) + ' ' + v.slice(5) },
        { kind: 'format', group: 'Другая запись', label: 'разбит пробелами по 4', value: v.replace(/(\d{4})/g, '$1 ').trim() },
      ].filter((b) => b.value !== null && b.value !== v);
    },
  },

  {
    id: 'passport',
    tab: 'numbers',
    title: 'Паспорт РФ (серия и номер)',
    hint: '5012 345678',
    gen: () => rndRegion() + digits(2) + ' ' + digits(6),
    validate(s) {
      const raw = String(s);
      if (!raw.trim()) return ['пустое значение'];
      const d = onlyDigits(raw);
      const issues = [];
      if (d.length !== 10) issues.push(`цифр ${d.length}, а нужно 10 (4 серия + 6 номер)`);
      if (d.length >= 2 && !REGION_CODES.includes(d.slice(0, 2))) issues.push(`код региона ${d.slice(0, 2)} не существует`);
      return issues;
    },
    breaks(v) {
      const d = onlyDigits(v);
      return [
        { kind: 'invalid', group: 'Логика', label: 'несуществующий код региона 98', value: '98' + d.slice(2), main: true },
        { kind: 'invalid', group: 'Длина', label: 'номер из 5 цифр', value: d.slice(0, 9), main: true },
        { kind: 'invalid', group: 'Длина', label: 'номер из 7 цифр', value: d + '7' },
        { kind: 'invalid', group: 'Длина', label: 'только серия', value: d.slice(0, 4) },
        { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
        { kind: 'invalid', group: 'Алфавит', label: 'латинская буква вместо цифры', value: twin(d, LATIN_TWIN) },
        { kind: 'invalid', group: 'Алфавит', label: 'кириллическая буква вместо цифры', value: twin(d, CYR_TWIN) },
        { kind: 'edge', group: 'Границы', label: 'серия 0000 и номер 000000', value: '0000 000000' },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
        { kind: 'edge', group: 'Пробелы', label: 'двойной пробел между серией и номером', value: v.replace(' ', '  ') },
        { kind: 'edge', group: 'Пробелы', label: 'неразрывный пробел', value: v.replace(' ', '\u00A0') },
        { kind: 'edge', group: 'Пробелы', label: 'невидимый символ U+200B', value: v.slice(0, 4) + '\u200B' + v.slice(4) },
        { kind: 'format', group: 'Другая запись', label: 'слитно, без пробела', value: d },
        { kind: 'format', group: 'Другая запись', label: 'серия и номер через дефис', value: d.slice(0, 4) + '-' + d.slice(4) },
        { kind: 'format', group: 'Другая запись', label: 'двое пробелов между парами серии', value: d.slice(0, 2) + ' ' + d.slice(2, 4) + ' ' + d.slice(4) },
      ].filter((b) => b.value !== null && b.value !== v);
    },
  },

  {
    id: 'coordinates',
    tab: 'numbers',
    title: 'Географические координаты',
    hint: 'широта, долгота (десятичные градусы)',
    gen() {
      // Реалистичные точки для тестовых задач вокруг Москвы.
      if (Math.random() < 0.1) return '55.819051, 37.371861';
      const latitude = 55.5 + Math.random() * 0.7;
      const longitude = 36.8 + Math.random() * 1.1;
      return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
    },
    validate(s) {
      const raw = String(s).trim();
      if (!raw) return ['пустое значение'];
      const match = raw.match(/^(-?\d+(?:[.,]\d+)?)\s*[,;]\s*(-?\d+(?:[.,]\d+)?)$/);
      if (!match) return ['ожидается формат «широта, долгота»'];
      const lat = Number(match[1].replace(',', '.'));
      const lon = Number(match[2].replace(',', '.'));
      const issues = [];
      if (lat < -90 || lat > 90) issues.push('широта должна быть от -90 до 90');
      if (lon < -180 || lon > 180) issues.push('долгота должна быть от -180 до 180');
      return issues;
    },
    breaks(v) {
      const [lat, lon] = String(v).split(',').map((part) => part.trim());
      return [
        { kind: 'invalid', group: 'Структура', label: 'нет долготы', value: lat, main: true },
        { kind: 'invalid', group: 'Структура', label: 'нет широты', value: lon },
        { kind: 'invalid', group: 'Диапазон', label: 'широта выше 90', value: `91, ${lon}` },
        { kind: 'invalid', group: 'Диапазон', label: 'долгота выше 180', value: `${lat}, 181` },
        { kind: 'invalid', group: 'Формат', label: 'текст вместо широты', value: `широта, ${lon}` },
        { kind: 'invalid', group: 'Формат', label: 'десятичная запятая без разделителя пары', value: `${lat.replace('.', ',')} ${lon}` },
        { kind: 'invalid', group: 'Формат', label: 'пусто', value: '' },
        { kind: 'invalid', group: 'Структура', label: 'три координаты', value: `${lat}, ${lon}, 1` },
        { kind: 'invalid', group: 'Формат', label: 'широта и долгота слиты', value: `${lat}${lon}` },
        { kind: 'edge', group: 'Границы', label: 'нулевые координаты', value: '0, 0' },
        { kind: 'edge', group: 'Формат', label: 'точка с запятой-разделителем', value: `${lat}; ${lon}` },
        { kind: 'format', group: 'Другая запись', label: 'пробел вместо запятой', value: `${lat} ${lon}` },
      ].filter((b) => b.value !== v);
    },
  },

  {
    id: 'kadastr_mo',
    tab: 'numbers',
    title: 'Кадастровый номер (МО)',
    hint: '50:20:0010101:25 — квартал 7 знаков',
    gen: () => `${MO_CODE}:${digits(2)}:00${digits(5)}:${digitsNz(4)}`,
    validate(s) {
      const raw = String(s).trim();
      if (!raw) return ['пустое значение'];
      const p = raw.split(':');
      const issues = [];
      if (p.length !== 4) return [`частей ${p.length}, а нужно 4 (регион:район:квартал:участок)`];
      if (p[0] !== MO_CODE) issues.push(`регион ${p[0]}, а для Московской области должен быть 50`);
      if (!/^\d{2}$/.test(p[1] || '')) issues.push('район должен быть 2 цифры');
      if (p[2] && !/^\d+$/.test(p[2])) issues.push('в квартале есть нецифровые символы');
      if (p[2] && /^\d+$/.test(p[2]) && p[2].length !== 7) issues.push(`квартал ${p[2].length} знаков, для МО нужно 7`);
      if (p[3] && (!/^\d+$/.test(p[3]) || +p[3] < 1)) issues.push('номер участка должен быть положительным числом');
      return issues;
    },
    breaks(v) {
      const p = String(v).split(':');
      const join = (a) => a.join(':');
      return [
        { kind: 'invalid', group: 'Логика МО', label: 'квартал 6 знаков вместо 7 — главный кейс', value: join([p[0], p[1], p[2].slice(0, 6), p[3]]), main: true },
        { kind: 'invalid', group: 'Логика МО', label: 'регион 77 (Москва) в поле МО', value: join(['77', p[1], p[2], p[3]]) },
        { kind: 'invalid', group: 'Логика МО', label: 'несуществующий регион 98', value: join(['98', p[1], p[2], p[3]]) },
        { kind: 'invalid', group: 'Структура', label: '3 части вместо 4', value: join([p[0], p[1], p[2]]) },
        { kind: 'invalid', group: 'Структура', label: '5 частей', value: v + ':1' },
        { kind: 'invalid', group: 'Длина', label: 'квартал 8 знаков', value: join([p[0], p[1], p[2] + '0', p[3]]) },
        { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
        { kind: 'invalid', group: 'Алфавит', label: 'кириллическая О вместо нуля в квартале', value: join([p[0], p[1], p[2].replace(/\d$/, 'О'), p[3]]) },
        { kind: 'invalid', group: 'Границы', label: 'номер участка 0', value: join([p[0], p[1], p[2], '0']) },
        { kind: 'edge', group: 'Пробелы', label: 'пробелы вокруг двоеточий', value: v.replace(/:/g, ' : ') },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
        { kind: 'format', group: 'Другая запись', label: 'разделители точками', value: v.replace(/:/g, '.') },
      ].filter((b) => b.value !== v);
    },
  },

  {
    id: 'kadastr_other',
    tab: 'numbers',
    title: 'Кадастровый номер (др. регион)',
    hint: '77:01:0001001:5 — квартал 6 знаков',
    gen() {
      const region = pick(REGION_CODES.filter((c) => c !== MO_CODE && c !== '98'));
      return `${region}:${digits(2)}:${digits(6)}:${digitsNz(4)}`;
    },
    validate(s) {
      const raw = String(s).trim();
      if (!raw) return ['пустое значение'];
      const p = raw.split(':');
      const issues = [];
      if (p.length !== 4) return [`частей ${p.length}, а нужно 4`];
      if (!REGION_CODES.includes(p[0])) issues.push(`регион ${p[0]} не существует`);
      if (p[0] === MO_CODE) issues.push('регион 50 — это Московская область, здесь ожидается другой регион');
      if (p[1] && !/^\d{1,2}$/.test(p[1])) issues.push('район должен быть числом (1–2 цифры)');
      if (p[2] && !/^\d+$/.test(p[2])) issues.push('в квартале есть нецифровые символы');
      if (p[2] && /^\d+$/.test(p[2]) && p[2].length !== 6) issues.push(`квартал ${p[2].length} знаков, а нужно 6`);
      return issues;
    },
    breaks(v) {
      const p = String(v).split(':');
      const join = (a) => a.join(':');
      return [
        { kind: 'invalid', group: 'Логика', label: 'квартал 7 знаков (как в МО)', value: join([p[0], p[1], p[2] + '0', p[3]]), main: true },
        { kind: 'invalid', group: 'Логика', label: 'регион 50 (МО) в поле другого региона', value: join(['50', p[1], p[2], p[3]]) },
        { kind: 'invalid', group: 'Логика', label: 'несуществующий регион 98', value: join(['98', p[1], p[2], p[3]]) },
        { kind: 'invalid', group: 'Структура', label: '3 части вместо 4', value: join([p[0], p[1], p[2]]) },
        { kind: 'invalid', group: 'Длина', label: 'квартал 5 знаков', value: join([p[0], p[1], p[2].slice(0, 5), p[3]]) },
        { kind: 'invalid', group: 'Длина', label: 'пусто', value: '' },
        { kind: 'invalid', group: 'Алфавит', label: 'буква вместо цифры в квартале', value: join([p[0], p[1], twin(p[2], LATIN_TWIN), p[3]]) },
        { kind: 'edge', group: 'Пробелы', label: 'пробел в начале (проверка trim)', value: ' ' + v },
        { kind: 'edge', group: 'Пробелы', label: 'пробелы вокруг двоеточий', value: v.replace(/:/g, ' : ') },
        { kind: 'format', group: 'Другая запись', label: 'разделители точками', value: v.replace(/:/g, '.') },
      ].filter((b) => b.value !== v);
    },
  },
];

export const ENTITY_BY_ID = Object.fromEntries(ENTITIES.map((e) => [e.id, e]));

export const TABS = [
  { id: 'numbers', title: 'Цифровые значения' },
  { id: 'latin', title: 'Латиница' },
  { id: 'cyrillic', title: 'Кириллица' },
  { id: 'mixed', title: 'Смешанные' },
  { id: 'refs', title: 'Регионы' },
];

export { REGIONS };