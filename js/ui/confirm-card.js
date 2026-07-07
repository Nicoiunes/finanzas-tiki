import { SUBCATEGORIES, TYPES } from '../categories.js';
import { todayISO, escapeHtml } from '../format.js';
import { addMovement, updateMovement } from '../state.js';
import { showToast } from './toast.js';

const modal = document.getElementById('confirm-modal');
const content = document.getElementById('confirm-content');
const titleEl = document.getElementById('confirm-title');

function closeModal() {
  modal.hidden = true;
}

export function openConfirmModal({ initial = {}, editingId = null, onSaved = null } = {}) {
  titleEl.textContent = editingId ? 'Editar movimiento' : 'Confirmá el movimiento';
  const type = initial.type || 'life';
  const amount = initial.amount ?? '';
  const subcategory = initial.subcategory || SUBCATEGORIES[type][0];
  const description = initial.description || '';
  const date = initial.date || todayISO();

  content.innerHTML = `
    <form id="confirm-form">
      <div class="field" style="margin-bottom:16px">
        <label>Categoría</label>
        <div class="segmented" id="confirm-type">
          ${Object.entries(TYPES).map(([key, meta]) => `
            <button type="button" data-type="${key}" class="${key === type ? 'is-active' : ''}">${meta.label}</button>
          `).join('')}
        </div>
      </div>
      <div class="field-row">
        <div class="field" id="field-c-amount">
          <label for="confirm-amount">Monto (ARS)</label>
          <input type="number" id="confirm-amount" inputmode="decimal" min="0" step="1" value="${amount}">
          <div class="field-error" hidden></div>
        </div>
        <div class="field" id="field-c-date">
          <label for="confirm-date">Fecha</label>
          <input type="date" id="confirm-date" value="${date}" max="${todayISO()}">
          <div class="field-error" hidden></div>
        </div>
      </div>
      <div class="field" id="field-c-subcategory">
        <label for="confirm-subcategory">Subcategoría</label>
        <select id="confirm-subcategory"></select>
      </div>
      <div class="field">
        <label for="confirm-description">Descripción</label>
        <input type="text" id="confirm-description" maxlength="80" value="${escapeHtml(description)}" placeholder="Opcional">
      </div>
      <div class="btn-block-row">
        <button type="button" class="btn btn-secondary" id="btn-confirm-cancel">Cancelar</button>
        <button type="submit" class="btn btn-primary">${editingId ? 'Guardar cambios' : 'Confirmar y guardar'}</button>
      </div>
    </form>
  `;

  let currentType = type;

  function populateSubcategories(selected) {
    const select = document.getElementById('confirm-subcategory');
    select.innerHTML = SUBCATEGORIES[currentType]
      .map((s) => `<option value="${s}" ${s === selected ? 'selected' : ''}>${s}</option>`)
      .join('');
  }
  populateSubcategories(subcategory);

  document.querySelectorAll('#confirm-type [data-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentType = btn.getAttribute('data-type');
      document.querySelectorAll('#confirm-type [data-type]').forEach((b) => b.classList.toggle('is-active', b === btn));
      populateSubcategories(SUBCATEGORIES[currentType][0]);
    });
  });

  function setError(fieldId, msg) {
    const field = document.getElementById(fieldId);
    const err = field.querySelector('.field-error');
    if (msg) { field.classList.add('has-error'); err.textContent = msg; err.hidden = false; }
    else { field.classList.remove('has-error'); err.hidden = true; }
  }

  document.getElementById('btn-confirm-cancel').addEventListener('click', closeModal);

  document.getElementById('confirm-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const amountVal = parseFloat(document.getElementById('confirm-amount').value);
    const dateVal = document.getElementById('confirm-date').value;
    const subcategoryVal = document.getElementById('confirm-subcategory').value;
    const descriptionVal = document.getElementById('confirm-description').value.trim();

    let valid = true;
    setError('field-c-amount', null);
    setError('field-c-date', null);

    if (!amountVal || amountVal <= 0) { setError('field-c-amount', 'El monto debe ser mayor a cero.'); valid = false; }
    if (!dateVal) { setError('field-c-date', 'Elegí una fecha.'); valid = false; }
    if (!valid) return;

    const payload = { amount: amountVal, type: currentType, subcategory: subcategoryVal, description: descriptionVal, date: dateVal };

    if (editingId) {
      updateMovement(editingId, payload);
      showToast('Movimiento actualizado.');
    } else {
      addMovement(payload);
      showToast('Movimiento guardado.');
    }
    closeModal();
    if (onSaved) onSaved();
  });

  modal.hidden = false;
}

document.getElementById('btn-close-confirm').addEventListener('click', closeModal);
