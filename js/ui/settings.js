import { getData, updateSettings, activeGoal } from '../state.js';
import { openGoalModal } from './goal-form.js';
import { exportData, loadLegacyData } from '../storage.js';
import { hasMigrated, accountIsEmpty, importLegacyData } from '../migration.js';
import { getCurrentEmail, signOut } from '../auth.js';
import { showToast } from './toast.js';
import { applyTheme } from '../theme.js';
import { escapeHtml } from '../format.js';

const container = document.getElementById('settings-content');

function legacyImportSection() {
  const legacy = loadLegacyData();
  const hasLegacyMovements = legacy && legacy.movements.length > 0;
  if (!hasLegacyMovements || hasMigrated() || !accountIsEmpty()) return '';
  return `
    <div class="section-title">Datos anteriores</div>
    <div class="card">
      <p class="text-muted" style="font-size:13px; margin-bottom:14px">
        Encontramos datos de la versión anterior de la app guardados en este dispositivo
        (${legacy.movements.length} movimiento${legacy.movements.length === 1 ? '' : 's'}). ¿Los importamos a tu cuenta?
      </p>
      <button class="btn btn-primary" id="btn-import-legacy" type="button">Importar mis datos anteriores</button>
    </div>
  `;
}

export function renderSettings() {
  const { settings } = getData();

  const email = getCurrentEmail();
  const goal = activeGoal();

  container.innerHTML = `
    <div class="section-title mt-0">Cuenta</div>
    <div class="card">
      <p class="text-muted" style="font-size:13px; margin-bottom:14px">${email ? escapeHtml(email) : 'Sesión activa'}</p>
      <button class="btn btn-danger" id="btn-logout" type="button">Cerrar sesión</button>
    </div>

    <div class="section-title">Objetivo de ahorro</div>
    <div class="card">
      <p class="text-muted" style="font-size:15px; margin-bottom:14px">
        ${goal
          ? `Tu objetivo activo es <strong style="color:var(--text)">${escapeHtml(goal.name)}</strong>. Lo ves en Resumen.`
          : 'No tenés un objetivo. Es opcional: si creás uno, aparece en Resumen con lo que te falta y cuánto separar por mes.'}
      </p>
      <button class="btn btn-secondary" id="btn-goal-settings" type="button">${goal ? 'Editar objetivo' : 'Crear objetivo'}</button>
    </div>

    <div class="section-title">Apariencia</div>
    <div class="card">
      <div class="field mt-0" style="margin-bottom:0">
        <label id="theme-label">Tema</label>
        <div class="segmented" id="theme-segmented" role="group" aria-labelledby="theme-label">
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

    <div class="section-title">Backup</div>
    <div class="card">
      <p class="text-muted" style="font-size:13px; margin-bottom:14px">Tus datos viven en la nube. Igual podés descargar una copia en JSON como respaldo manual.</p>
      <button class="btn btn-secondary" id="btn-export" type="button">Exportar JSON</button>
    </div>

    ${legacyImportSection()}
  `;

  document.getElementById('btn-goal-settings').addEventListener('click', () => {
    document.getElementById('settings-modal').hidden = true;
    openGoalModal(goal);
  });

  document.getElementById('exchange-rate').addEventListener('change', (e) => {
    const value = parseFloat(e.target.value);
    if (!value || value <= 0) { showToast('El tipo de cambio debe ser mayor a cero.', 'error'); return; }
    updateSettings({ exchangeRate: value });
    showToast('Tipo de cambio actualizado.');
  });

  document.querySelectorAll('[data-theme-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const theme = btn.getAttribute('data-theme-opt');
      updateSettings({ theme });
      applyTheme(theme);
      renderSettings();
    });
  });

  document.getElementById('btn-logout').addEventListener('click', async () => {
    if (!confirm('¿Cerrar sesión?')) return;
    try {
      await signOut();
      document.getElementById('settings-modal').hidden = true;
    } catch (err) {
      showToast('No se pudo cerrar sesión. Intentá de nuevo.', 'error');
    }
  });

  document.getElementById('btn-export').addEventListener('click', () => {
    if (exportData(getData())) showToast('Backup descargado.');
  });

  const importBtn = document.getElementById('btn-import-legacy');
  if (importBtn) {
    importBtn.addEventListener('click', async () => {
      if (!confirm('Esto copia tus datos guardados en este dispositivo a tu cuenta. ¿Continuar?')) return;
      const legacy = loadLegacyData();
      if (!legacy) { showToast('No se encontraron datos para importar.', 'error'); return; }
      importBtn.disabled = true;
      importBtn.textContent = 'Importando…';
      try {
        await importLegacyData(legacy);
        showToast('Datos importados correctamente.');
        renderSettings();
      } catch (err) {
        showToast('No se pudo completar la importación. Intentá de nuevo.', 'error');
        importBtn.disabled = false;
        importBtn.textContent = 'Importar mis datos anteriores';
      }
    });
  }
}
