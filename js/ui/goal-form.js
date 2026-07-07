import { createGoal, updateGoal, completeGoal, archiveGoal } from '../state.js';
import { todayISO, escapeHtml } from '../format.js';
import { showToast } from './toast.js';

function closeModal() {
  document.getElementById('goal-modal').hidden = true;
}

export function openGoalModal(goal) {
  const modal = document.getElementById('goal-modal');
  const content = document.getElementById('goal-content');
  const title = document.getElementById('goal-title');
  title.textContent = goal ? 'Editar objetivo' : 'Nuevo objetivo';

  content.innerHTML = `
    <form id="goal-form">
      <div class="field" id="field-name">
        <label for="goal-name">Nombre</label>
        <input type="text" id="goal-name" placeholder="Ej: Viaje a Miami" value="${escapeHtml(goal?.name || '')}" maxlength="60">
        <div class="field-error" hidden></div>
      </div>
      <div class="field-row">
        <div class="field" id="field-amount">
          <label for="goal-amount">Monto objetivo</label>
          <input type="number" id="goal-amount" inputmode="decimal" min="0" step="1" value="${goal?.amount ?? ''}">
          <div class="field-error" hidden></div>
        </div>
        <div class="field" style="max-width:120px">
          <label for="goal-currency">Moneda</label>
          <select id="goal-currency">
            <option value="ARS" ${goal?.currency === 'ARS' || !goal ? 'selected' : ''}>ARS</option>
            <option value="USD" ${goal?.currency === 'USD' ? 'selected' : ''}>USD</option>
          </select>
        </div>
      </div>
      <div class="field" id="field-deadline">
        <label for="goal-deadline">Fecha límite</label>
        <input type="date" id="goal-deadline" min="${todayISO()}" value="${goal?.deadline || ''}">
        <div class="field-error" hidden></div>
      </div>
      <button type="submit" class="btn btn-primary">${goal ? 'Guardar cambios' : 'Crear objetivo'}</button>
    </form>
    ${goal ? `
      <div class="divider-label">Otras acciones</div>
      <div class="btn-block-row">
        <button class="btn btn-secondary" id="btn-goal-complete" type="button">Marcar cumplido</button>
        <button class="btn btn-danger" id="btn-goal-archive" type="button">Archivar</button>
      </div>
    ` : ''}
  `;

  function setError(fieldId, msg) {
    const field = document.getElementById(fieldId);
    const err = field.querySelector('.field-error');
    if (msg) {
      field.classList.add('has-error');
      err.textContent = msg;
      err.hidden = false;
    } else {
      field.classList.remove('has-error');
      err.hidden = true;
    }
  }

  document.getElementById('goal-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('goal-name').value.trim();
    const amount = parseFloat(document.getElementById('goal-amount').value);
    const currency = document.getElementById('goal-currency').value;
    const deadline = document.getElementById('goal-deadline').value;

    let valid = true;
    setError('field-name', null);
    setError('field-amount', null);
    setError('field-deadline', null);

    if (!name) { setError('field-name', 'Ingresá un nombre.'); valid = false; }
    if (!amount || amount <= 0) { setError('field-amount', 'El monto debe ser mayor a cero.'); valid = false; }
    if (!deadline) { setError('field-deadline', 'Elegí una fecha límite.'); valid = false; }
    else if (deadline < todayISO()) { setError('field-deadline', 'La fecha debe ser hoy o futura.'); valid = false; }

    if (!valid) return;

    if (goal) {
      updateGoal(goal.id, { name, amount, currency, deadline });
      showToast('Objetivo actualizado.');
    } else {
      createGoal({ name, amount, currency, deadline });
      showToast('Objetivo creado.');
    }
    closeModal();
  });

  if (goal) {
    document.getElementById('btn-goal-complete').addEventListener('click', () => {
      completeGoal(goal.id);
      showToast('¡Objetivo marcado como cumplido!');
      closeModal();
    });
    document.getElementById('btn-goal-archive').addEventListener('click', () => {
      if (!confirm('¿Archivar este objetivo? Vas a poder crear uno nuevo después.')) return;
      archiveGoal(goal.id);
      showToast('Objetivo archivado.');
      closeModal();
    });
  }

  modal.hidden = false;
}

document.getElementById('btn-close-goal').addEventListener('click', closeModal);
