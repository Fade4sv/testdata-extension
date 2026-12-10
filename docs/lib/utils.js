// Утилиты: случайность, контрольные суммы, работа со строками.

export const rnd = (n) => Math.floor(Math.random() * n);
export const digit = () => rnd(10);
export const pick = (arr) => arr[rnd(arr.length)];

export function digits(n) {
  let s = '';
  for (let i = 0; i < n; i++) s += digit();
  return s;
}

// Первая цифра не ноль — для значений, где ведущий ноль недопустим.
export function digitsNz(n) {
  return String(1 + rnd(9)) + digits(n - 1);
}

export function format(template, value) {
  // '###-###-### ##' + '11223344595' -> '112-233-445 95'
  let i = 0;
  return template.replace(/#/g, () => value[i++] ?? '');
}

export function onlyDigits(s) {
  return String(s).replace(/\D/g, '');
}

export function luhn(str) {
  let sum = 0;
  for (let i = 0; i < str.length; i++) {
    let d = +str[str.length - 1 - i];
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10;
}

// СНИЛС: сумма первых 9 цифр; <100 → сумма, 100/101 → 00, >101 → остаток от /101.
export function snilsCheckDigit(first9) {
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += +first9[i] * (9 - i);
  if (sum < 100) return sum;
  if (sum === 100 || sum === 101) return 0;
  return sum % 101 === 100 ? 0 : sum % 101;
}

export function snilsValid(d11) {
  if (!/^\d{11}$/.test(d11)) return false;
  if (/^0+$/.test(d11)) return false;
  // номера 001-001-998 и ниже не выдаются
  return snilsCheckDigit(d11.slice(0, 9)) === +d11.slice(9);
}

// ИНН ФЛ: 10 контрольных весовых коэффициентов на 10 первых, 11-я цифра; для 12-значного — два разряда.
const W10 = [2, 4, 10, 3, 5, 9, 4, 6, 8];
const W11 = [7, 2, 4, 10, 3, 5, 9, 4, 6, 8];
const W12 = [3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8];

const csum = (s, w) => (s.split('').reduce((a, c, i) => a + +c * w[i], 0) % 11) % 10;

export function innFizikValid(d) {
  if (!/^\d{12}$/.test(d)) return false;
  if (/^0+$/.test(d)) return false;
  return (
    csum(d.slice(0, 10), W11) === +d[10] && csum(d.slice(0, 11), W12) === +d[11]
  );
}

export function innYurikValid(d) {
  if (!/^\d{10}$/.test(d)) return false;
  if (/^0+$/.test(d)) return false;
  return csum(d.slice(0, 9), W10) === +d[9];
}

// ОГРН 13 / ОГРНИП 15: контрольная цифра = остаток от деления первых (n-1) цифр на (n-2).
export function ogrnValid(d) {
  if (!/^\d{13}$/.test(d)) return false;
  const base = BigInt(d.slice(0, 12));
  return Number(base % 11n) % 10 === +d[12];
}

export function ogrnipValid(d) {
  if (!/^\d{15}$/.test(d)) return false;
  const base = BigInt(d.slice(0, 14));
  return Number(base % 13n) % 10 === +d[14];
}

// БИК: 9 цифр, первые две — код региона РФ.
export function bikValid(d) {
  return /^\d{9}$/.test(d) && /^\d{2}$/.test(d.slice(0, 2));
}

// Расчётный счёт: 20 цифр, 9-я цифра — контрольный разряд по БИК (алгоритм ЦБ).
// Префикс = 3 последние цифры БИК для счёта в кредитной организации.
// Для БИК РКЦ (5–6 разряды = 00) правило другое — такая проверка здесь не поддерживается.
const RS_W = [7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1];

export function rsBikSupported(bik) {
  return /^\d{9}$/.test(bik) && bik.slice(4, 6) !== '00';
}

export function rsValid(rs, bik) {
  if (!/^\d{20}$/.test(rs) || !rsBikSupported(bik)) return false;
  if (/^0+$/.test(rs)) return false;
  const prefix = bik.slice(6, 9);
  const target = rs.split('').map(Number);
  const fits = [];
  for (let k = 0; k <= 9; k++) {
    target[8] = k;
    const test = (prefix + target.join('')).split('').map(Number);
    if (test.reduce((a, c, i) => a + c * RS_W[i], 0) % 10 === 0) fits.push(k);
  }
  return fits.includes(+rs[8]);
}

// Кадастровый номер: A:B:C:D — регион, район, квартал, номер участка.
export function kadastrValid(s) {
  const parts = String(s).split(':');
  if (parts.length !== 4) return false;
  const [a, b, c, d] = parts;
  if (!/^\d{2}$/.test(a)) return false;
  if (!/^\d{1,2}$/.test(b) && !/^\d{2,3}$/.test(b)) return false;
  if (!/^\d{6,7}$/.test(c)) return false;
  if (!/^\d+$/.test(d) || +d < 1) return false;
  return true;
}

// Паспорт РФ: серия 4 цифры (первые две — регион) + номер 6 цифр.
export function passportValid(series, number) {
  return /^\d{4}$/.test(series) && /^\d{6}$/.test(number);
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}