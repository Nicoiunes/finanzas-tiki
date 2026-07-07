import { getData, subscribe } from './state.js';
import { applyTheme } from './theme.js';
import { showToast } from './ui/toast.js';
import { renderHome } from './ui/home.js';
import { renderIncome } from './ui/income.js';
import { renderRegister } from './ui/register.js';
import { renderCharts } from './charts.js';
import { renderHistory } from './ui/history.js';
import { renderSettings } from './ui/settings.js';

const TABS = ['home', 'income', 'register', 'charts', 'history'];
const renderers = {
  home: renderHome,
  income: renderIncome,
  register: renderRegister,
  charts: renderCharts,
  history: renderHistory
};

let activeTab = 'home';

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
    btn.classList.toggle('is-active', btn.getAttribute('data-tab-target') === tab);
  });
  renderActiveTab();
}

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

switchTab('home');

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
