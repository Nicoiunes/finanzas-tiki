import { supabase } from './supabase-client.js';
import { setCurrentEmail } from './auth.js';
import { getData, subscribe, initState, currentMonthKey } from './state.js';
import { formatMonthLabel } from './format.js';
import { applyTheme } from './theme.js';
import { showToast } from './ui/toast.js';
import { renderAuthScreen } from './ui/auth-screen.js';
import { renderSummary } from './ui/summary.js';
import { renderIncome } from './ui/income.js';
import { renderRegister } from './ui/register.js';
import { renderHistory } from './ui/history.js';
import { renderSettings } from './ui/settings.js';

const TABS = ['register', 'summary', 'income', 'history'];
const renderers = {
  register: renderRegister,
  summary: renderSummary,
  income: renderIncome,
  history: renderHistory
};

const TITLES = {
  register: 'Registrar',
  summary: 'Resumen',
  income: 'Ingresos',
  history: 'Historial'
};

let activeTab = 'register';
let appStarted = false;

function renderActiveTab() {
  renderers[activeTab]();
}

function switchTab(tab) {
  if (!TABS.includes(tab)) return;
  activeTab = tab;
  TABS.forEach((t) => {
    document.getElementById(`tab-${t}`).hidden = t !== tab;
  });
  document.querySelectorAll('.nav-item').forEach((btn) => {
    const isActive = btn.getAttribute('data-tab-target') === tab;
    btn.classList.toggle('is-active', isActive);
    if (isActive) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  document.getElementById('page-title').textContent = TITLES[tab];
  document.getElementById('page-subtitle').textContent = formatMonthLabel(currentMonthKey());
  window.scrollTo(0, 0);
  renderActiveTab();
}

function startApp() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab-target')));
  });

  document.getElementById('btn-settings').addEventListener('click', () => {
    renderSettings();
    document.getElementById('settings-modal').hidden = false;
  });
  document.getElementById('btn-close-settings').addEventListener('click', () => {
    document.getElementById('settings-modal').hidden = true;
  });

  document.querySelectorAll('.modal-overlay').forEach((overlay) => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.hidden = true;
    });
  });

  applyTheme(getData().settings.theme);

  subscribe(() => {
    renderActiveTab();
  });

  switchTab('register');

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then((registration) => {
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              showToast('Hay una nueva versión disponible. Recargá la app para actualizar.');
            }
          });
        });
      }).catch(() => {
        /* offline install not critical for first run */
      });
    });
  }
}

const bootSplash = document.getElementById('boot-splash');
const authScreen = document.getElementById('auth-screen');
const appShell = document.getElementById('app-shell');

supabase.auth.onAuthStateChange(async (_event, session) => {
  setCurrentEmail(session?.user?.email ?? null);
  if (session) {
    authScreen.hidden = true;
    if (!appStarted) {
      appStarted = true;
      bootSplash.hidden = false;
      appShell.hidden = true;
      try {
        await initState();
      } catch (err) {
        showToast('No se pudieron cargar tus datos. Revisá tu conexión.', 'error');
      }
      bootSplash.hidden = true;
      appShell.hidden = false;
      startApp();
    } else {
      bootSplash.hidden = true;
      appShell.hidden = false;
    }
  } else {
    appStarted = false;
    bootSplash.hidden = true;
    appShell.hidden = true;
    renderAuthScreen();
    authScreen.hidden = false;
  }
});
