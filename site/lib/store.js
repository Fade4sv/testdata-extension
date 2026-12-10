// Пользовательские записи: свои значения поверх каталога. Хранятся в chrome.storage.local,
// в превью-режиме (без расширения) — в localStorage.

const KEY = 'td_user_entries_v1';
const hasStorage = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;

export async function loadEntries() {
  try {
    if (hasStorage) {
      const r = await chrome.storage.local.get(KEY);
      return r[KEY] || {};
    }
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export async function saveEntries(all) {
  if (hasStorage) await chrome.storage.local.set({ [KEY]: all });
  else localStorage.setItem(KEY, JSON.stringify(all));
}

export function newEntryId() {
  return 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}