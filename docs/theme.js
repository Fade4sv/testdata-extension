// Тема применяется до первой отрисовки — иначе при старте мелькает светлый фон.
(function () {
  try {
    var saved = localStorage.getItem('td_theme');
    if (saved === 'dark' || saved === 'light') {
      document.documentElement.setAttribute('data-theme', saved);
      document.documentElement.style.colorScheme = saved;
    }
  } catch (e) { /* приватный режим — работаем на системной теме */ }
})();