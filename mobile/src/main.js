import '@fortawesome/fontawesome-free/css/all.min.css';
import './styles.css';

import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';

import { loadSession, setUnauthorizedHandler } from './api.js';
import { route, startRouter, navigate, isRootTab, goBack } from './router.js';
import { applyTheme, currentTheme } from './theme.js';
import { toast } from './ui.js';

import { loginPage, signupPage, forgotPage } from './pages/auth.js';
import { homePage } from './pages/home.js';
import { exchangePage } from './pages/exchange.js';
import { exchangeFormPage } from './pages/exchangeForm.js';
import { profilePage, userPage } from './pages/profile.js';
import { settingsPage } from './pages/settings.js';
import { gamesPage } from './pages/games.js';
import { quickRafflePage } from './pages/quickRaffle.js';
import { elephantPage } from './pages/elephant.js';
import { hotPotatoPage } from './pages/hotPotato.js';
import { neverHaveIPage } from './pages/neverHaveI.js';

route('/login', loginPage, { public: true, guestOnly: true });
route('/signup', signupPage, { public: true, guestOnly: true });
route('/forgot', forgotPage, { public: true, guestOnly: true });
route('/home', homePage, { tab: '/home', title: 'Mis intercambios' });
route('/new', exchangeFormPage, { back: true, title: 'Nuevo intercambio' });
route('/exchange/:id', exchangePage, { back: true, title: 'Intercambio' });
route('/exchange/:id/edit', exchangeFormPage, { back: true, title: 'Editar intercambio' });
route('/games', gamesPage, { tab: '/games', title: 'Juegos' });
route('/games/quick', quickRafflePage, { back: true, title: 'Sorteo rápido' });
route('/games/elephant', elephantPage, { back: true, title: 'Elefante blanco' });
route('/games/potato', hotPotatoPage, { back: true, title: 'Papa caliente' });
route('/games/never', neverHaveIPage, { back: true, title: 'Yo nunca nunca' });
route('/profile', profilePage, { tab: '/profile', title: 'Mi perfil' });
route('/user/:id', userPage, { back: true, title: 'Perfil' });
route('/settings', settingsPage, { tab: '/settings', title: 'Ajustes' });

async function start() {
  applyTheme(currentTheme());
  await loadSession();

  setUnauthorizedHandler(() => {
    toast('Tu sesión expiró. Inicia sesión de nuevo.', 'info');
    navigate('/login', { replace: true });
  });

  if (Capacitor.isNativePlatform()) {
    // Botón "atrás" de Android: primero cierra hojas abiertas, luego navega, y en las pestañas sale de la app
    App.addListener('backButton', () => {
      const ev = new Event('app:back', { cancelable: true });
      window.dispatchEvent(ev);
      if (ev.defaultPrevented) return;
      if (isRootTab()) App.exitApp();
      else goBack();
    });
    SplashScreen.hide().catch(() => {});
  }

  startRouter();
}

start();
