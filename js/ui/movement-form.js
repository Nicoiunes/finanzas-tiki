import { SUBCATEGORIES, TYPES } from '../categories.js';
import { todayISO, escapeHtml } from '../format.js';
import { activeGoal } from '../state.js';

const GOAL_SUBCATEGORY = 'Aporte a Objetivo';

const SAVE_LABELS = {
  life: 'Guardar gasto',
  invest: 'Guardar inversión',
  save: 'Guardar ahorro'
};

// Sin objetivo activo no tiene sentido ofrecer "Aporte a Objetivo".
// Si se está editando un movimiento que ya la tiene, se mantiene.
function subcategoriesFor(type, keep) {
  const list = SUBCATEGORIES[type];
  if (type !== 'save' || activeGoal()) return list;
  return list.filter((s) => s !== GOAL_SUBCATEGORY || s === keep);
}

/**
 * Dibuja el formulario de un movimiento dentro de `root`.
 * Lo usan la pestaña Registrar (nuevo) y la hoja de edición.
 * onSubmit recibe { amount, type, subcategory, description, date }.
 */
export function mountMovementForm(root, { initial = {}, idPrefix = 'mv', submitLabel = null, onSubmit, extraActions = '' } = {}) {
  let currentType = initial.type || 'life';
  let currentSub = initial.subcategory || subcategoriesFor(currentType)[0];
  const keepSub = initial.subcategory || null;
  const id = (name) => `${idPrefix}-${name}`;

  root.innerHTML = `
    <form id="${id('form')}" novalidate>
      <div class="card amount-card" id="${id('field-amount')}">
        <label for="${id('amount')}">Monto</label>
        <div class="amount-input-wrap">
          <span class="currency" aria-hidden="true">$</span>
          <input type="number" class="amount-input" id="${id('amount')}" inputmode="decimal" min="0" step="1" placeholder="0" value="${initial.amount ?? ''}">
        </div>
        <div class="field-error" hidden></div>
      </div>

      <div class="card desc-card">
        <label for="${id('description')}" class="desc-label">Descripción</label>
        <input type="text" class="desc-input" id="${id('description')}" maxlength="120" autocomplete="off" value="${escapeHtml(initial.description || '')}" placeholder="¿En qué fue? Ej: súper del finde">
      </div>

      <div class="block">
        <div class="block-label" id="${id('type-label')}">Tipo</div>
        <div class="segmented" id="${id('type')}" role="group" aria-labelledby="${id('type-label')}">
          ${Object.entries(TYPES).map(([key, meta]) => `
            <button type="button" data-type="${key}" class="${key === currentType ? 'is-active' : ''}" aria-pressed="${key === currentType}">${meta.label}</button>
          `).join('')}
        </div>
      </div>

      <div class="block">
        <div class="block-label" id="${id('sub-label')}">Categoría</div>
        <div class="chips" id="${id('subs')}" role="group" aria-labelledby="${id('sub-label')}"></div>
      </div>

      <div class="form-list">
        <div class="form-row" id="${id('field-date')}">
          <label for="${id('date')}">Fecha</label>
          <input type="date" id="${id('date')}" value="${initial.date || todayISO()}" max="${todayISO()}">
        </div>
      </div>
      <div class="field-error" id="${id('date-error')}" hidden style="margin:-6px 0 12px 16px"></div>

      <button type="submit" class="btn btn-primary" id="${id('submit')}"></button>
      ${extraActions}
    </form>
  `;

  const submitBtn = root.querySelector(`#${id('submit')}`);

  function renderSubs() {
    const subs = subcategoriesFor(currentType, keepSub);
    if (!subs.includes(currentSub)) currentSub = subs[0];
    const cls = TYPES[currentType].className;
    root.querySelector(`#${id('subs')}`).innerHTML = subs.map((s) => `
      <button type="button" class="chip ${cls} ${s === currentSub ? 'is-active' : ''}" data-sub="${escapeHtml(s)}" aria-pressed="${s === currentSub}">${escapeHtml(s)}</button>
    `).join('');
    root.querySelectorAll(`#${id('subs')} [data-sub]`).forEach((btn) => {
      btn.addEventListener('click', () => {
        currentSub = btn.getAttribute('data-sub');
        renderSubs();
      });
    });
    submitBtn.textContent = submitLabel || SAVE_LABELS[currentType];
  }
  renderSubs();

  root.querySelectorAll(`#${id('type')} [data-type]`).forEach((btn) => {
    btn.addEventListener('click', () => {
      currentType = btn.getAttribute('data-type');
      root.querySelectorAll(`#${id('type')} [data-type]`).forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      currentSub = subcategoriesFor(currentType, keepSub)[0];
      renderSubs();
    });
  });

  const amountField = root.querySelector(`#${id('field-amount')}`);
  const amountErr = amountField.querySelector('.field-error');
  const dateErr = root.querySelector(`#${id('date-error')}`);

  function setError(el, field, msg) {
    if (msg) { field?.classList.add('has-error'); el.textContent = msg; el.hidden = false; }
    else { field?.classList.remove('has-error'); el.hidden = true; }
  }

  root.querySelector(`#${id('form')}`).addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseFloat(root.querySelector(`#${id('amount')}`).value);
    const date = root.querySelector(`#${id('date')}`).value;
    const description = root.querySelector(`#${id('description')}`).value.trim();

    let valid = true;
    setError(amountErr, amountField, null);
    setError(dateErr, null, null);
    if (!amount || amount <= 0) { setError(amountErr, amountField, 'Poné un monto mayor a cero.'); valid = false; }
    if (!date) { setError(dateErr, null, 'Elegí una fecha.'); valid = false; }
    if (!valid) return;

    onSubmit({ amount, type: currentType, subcategory: currentSub, description, date });
  });

  return {
    focusAmount() { root.querySelector(`#${id('amount')}`).focus(); }
  };
}
