import { getData, updateSettings, replaceData } from '../state.js';
import { exportData, parseImportFile } from '../storage.js';
import { showToast } from './toast.js';
import { applyTheme } from '../theme.js';

const container = document.getElementById('settings-content');

export function renderSettings() {
  const { settings } = getData();

  container.innerHTML = `
    <div class="section-title mt-0">Apariencia</div>
    <div class="card">
      <div class="field mt-0" style="margin-bottom:0">
        <label>Tema</label>
        <div class="segmented" id="theme-segmented">
          <button type="button" data-theme-opt="light" class="${settings.theme === 'light' ? 'is-active' : ''}">Claro</button>
          <button type="button" data-theme-opt="dark" class="${settings.theme === 'dark' ? 'is-active' : ''}">Oscuro</button>
          <button type="button" data-theme-opt="system" class="${settings.theme === 'system' ? 'is-active' : ''}">Sistema</button>
        </div>
      </div>
    </div>

    <div class="section-title">Tipo de cambio</div>
    <div class="card">
      <div class="field mt-0" style="margin-bottom:0">
        <label for="exchange-rate">Dólar (ARS por USD)</label>
        <input type="number" id="exchange-rate" inputmode="decimal" min="0" step="1" value="${settings.exchangeRate}">
        <div class="field-hint">Se usa para convertir objetivos en USD.</div>
      </div>
    </div>

    <div class="section-title">API de Claude</div>
    <div class="card">
      <div class="field mt-0" style="margin-bottom:0">
        <label for="api-key">API Key</label>
        <input type="password" id="api-key" placeholder="sk-ant-..." value="${settings.apiKey || ''}" autocomplete="off">
        <div class="field-hint">Se guarda solo en este dispositivo. Necesaria para el registro por lenguaje natural. Generala en console.anthropic.com — el uso tiene costo por token.</div>
      </div>
    </div>

    <div class="section-title">Backup</div>
    <div class="card">
      <p class="text-muted" style="font-size:13px; margin-bottom:14px">Tus datos viven solo en este navegador. Exportá un backup para no perderlos si cambiás de dispositivo o borrás el sitio.</p>
      <div class="btn-block-row">
        <button class="btn btn-secondary" id="btn-export" type="button">Exportar JSON</button>
        <button class="btn btn-secondary" id="btn-import" type="button">Importar JSON</button>
      </div>
      <input type="file" id="import-file" accept="application/json" hidden>
    </div>
  `;

  document.getElementById('exchange-rate').addEventListener('change', (e) => {
    const value = parseFloat(e.target.value);
    if (!value || value <= 0) { showToast('El tipo de cambio debe ser mayor a cero.', 'error'); return; }
    updateSettings({ exchangeRate: value });
    showToast('Tipo de cambio actualizado.');
  });

  document.getElementById('api-key').addEventListener('change', (e) => {
    updateSettings({ apiKey: e.target.value.trim() });
    showToast('API key guardada.');
  });

  document.querySelectorAll('[data-theme-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const theme = btn.getAttribute('data-theme-opt');
      updateSettings({ theme });
      applyTheme(theme);
      renderSettings();
    });
  });

  document.getElementById('btn-export').addEventListener('click', () => {
    if (exportData(getData())) showToast('Backup descargado.');
  });

  const fileInput = document.getElementById('import-file');
  document.getElementById('btn-import').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportFile(text);
      if (!parsed) return;
      if (!confirm('Esto reemplaza tus datos actuales con los del backup. ¿Continuar?')) return;
      const currentApiKey = getData().settings.apiKey;
      parsed.settings.apiKey = currentApiKey;
      replaceData(parsed);
      applyTheme(parsed.settings.theme);
      showToast('Datos importados correctamente.');
      renderSettings();
    } catch (err) {
      showToast('No se pudo importar el archivo.', 'error');
    }
    fileInput.value = '';
  });
}
