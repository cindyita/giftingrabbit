import { Preferences } from '@capacitor/preferences';

export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const WEB_URL = (import.meta.env.VITE_WEB_URL || API_URL).replace(/\/$/, '');

let token = null;
let currentUser = null;
let onUnauthorized = () => {};

export class ApiError extends Error {
  constructor(kind, code) {
    super(kind);
    this.kind = kind; // network | auth | rate | server
    this.code = code;
  }
}

export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export async function loadSession() {
  token = (await Preferences.get({ key: 'token' })).value;
  const user = (await Preferences.get({ key: 'user' })).value;
  currentUser = user ? JSON.parse(user) : null;
  return { token, user: currentUser };
}

export async function saveSession(newToken, user) {
  token = newToken;
  currentUser = user || (newToken ? currentUser : null);
  if (newToken) {
    await Preferences.set({ key: 'token', value: newToken });
  } else {
    await Preferences.remove({ key: 'token' });
  }
  if (user) {
    await Preferences.set({ key: 'user', value: JSON.stringify(user) });
  } else if (!newToken) {
    await Preferences.remove({ key: 'user' });
  }
}

/** Actualiza los datos guardados del usuario (sin tocar el token). */
export async function setUser(user) {
  currentUser = user;
  await Preferences.set({ key: 'user', value: JSON.stringify(user) });
}

export function getUser() {
  return currentUser;
}

export function hasToken() {
  return !!token;
}

/**
 * Llama a la API. Devuelve el "result" tal cual lo responde el PHP
 * (los mismos códigos que la web: 1 ok, 0 error, 6 sin permiso...).
 */
export async function api(action, data = {}) {
  const headers = {};
  if (token) headers['X-Auth-Token'] = token;

  let body;
  if (data instanceof FormData) {
    body = data;
  } else {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(data);
  }

  let res;
  try {
    res = await fetch(`${API_URL}/api/index.php?action=${encodeURIComponent(action)}`, {
      method: 'POST',
      headers,
      body,
    });
  } catch (e) {
    throw new ApiError('network');
  }

  let json;
  try {
    json = await res.json();
  } catch (e) {
    throw new ApiError('server', res.status);
  }

  const result = json?.result;
  if (result === 5 && action !== 'login') {
    await saveSession(null, null);
    onUnauthorized();
    throw new ApiError('auth', 5);
  }
  if (result === 'too_many_attempts') throw new ApiError('rate');
  if (result === 'error' || result === 'unknown_action') throw new ApiError('server');
  return result;
}

/** URL de una imagen subida al servidor, o la imagen por defecto de la app. */
export function imgUrl(folder, file, fallback = 'img/defaultimgsq.webp') {
  if (!file) return fallback;
  return `${API_URL}/assets/img/${folder}/${encodeURIComponent(file)}`;
}

export function errorMessage(err) {
  if (err instanceof ApiError) {
    if (err.kind === 'network') return `No se pudo conectar con ${API_URL ? new URL(API_URL).host : '(falta VITE_API_URL)'}. Revisa tu internet.`;
    if (err.kind === 'rate') return 'Demasiados intentos. Espera unos minutos.';
    if (err.kind === 'server') return `El servidor respondió con un error${err.code ? ` (${err.code})` : ''}. Intenta más tarde.`;
    if (err.kind === 'auth') return 'Tu sesión expiró. Inicia sesión de nuevo.';
  }
  return 'Algo salió mal. Intenta de nuevo.';
}
