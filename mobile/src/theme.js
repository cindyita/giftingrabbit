import { StatusBar, Style } from '@capacitor/status-bar';
import { Capacitor } from '@capacitor/core';

export function currentTheme() {
  try {
    const saved = localStorage.getItem('theme');
    if (saved) return saved;
  } catch (e) {}
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('theme', theme);
  } catch (e) {}
  if (Capacitor.isNativePlatform()) {
    // La barra superior es naranja en ambos temas: íconos claros
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  }
}
