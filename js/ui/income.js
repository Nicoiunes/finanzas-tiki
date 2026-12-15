import { sortedIncomes, addIncome, deleteIncome, currentMonthKey } from '../state.js';
import { formatMoney, formatMonthLabel } from '../format.js';
import { showToast } from './toast.js';

const container = document.getElementById('income-content');
let editingId = null;

export function renderIncome() {
  const incomes = sortedIncomes();

  container.innerHTML = `
    <div class="section-title mt-0">Ingreso del mes</div>
    <div class="card">
      <form id="income-form">
        <div class="field" id="field-month">
          <label for="income-month">Mes</label>
          <input type="month" id="income-month" value="${currentMonthKey()}">
          <div class="field-error" hidden></div>
        </div>
        <div class="field-row">
          <div class="field" id="field-salary">
            <label for="income-salary">Sueldo fijo</label>
            <input type="number" id="income-salary" inputmode="decimal" min="0" step="1" placeholder="0">
            <div class="field-error" hidden></div>
          </div>
          <div class="field" id="field-bonus">
            <label for="income-bonus">Bono</label>
            <input type="number" id="income-bonus" inputmode="decimal" min="0" step="1" placeholder="0">
            <div class="field-error" hidden></div>
          </div>
        </div>
        <button type="submit" class="btn btn-primary" id="income-submit">Guardar ingreso</button>
      </form>
    </div>

    <div class="section-title">Meses cargados</div>
    ${incomes.length === 0 ? `
      <div class="card">
        <p class="caption">Todavía no cargaste ningún mes.</p>
      </div>
    ` : `
      <div class="card" style="padding:4px 16px">
        ${incomes.map((i) => `
          <div class="list-item">
            <div class="list-item-main">
              <div class="list-item-title">${formatMonthLabel(i.month)}</div>
              <div class="list-item-sub">Sueldo ${formatMoney(i.salary)} · Bono ${formatMoney(i.bonus)}</div>
            </div>
            <div class="list-item-amount amount">${formatMoney(i.salary + i.bonus)}</div>
            <div class="list-item-actions">
              <button class="icon-btn" data-edit-income="${i.id}" aria-label="Editar ingreso de ${formatMonthLabel(i.month)}" type="button">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              </button>
              <button class="icon-btn" data-delete-income="${i.id}" aria-label="Borrar ingreso de ${formatMonthLabel(i.month)}" type="button">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    `}
  `;

  function setError(fieldId, msg) {
    const field = document.getElementById(fieldId);
    const err = field.querySelector('.field-error');
    if (msg) { field.classList.add('has-error'); err.textContent = msg; err.hidden = false; }
    else { field.classList.remove('has-error'); err.hidden = true; }
  }

  document.getElementById('income-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const month = document.getElementById('income-month').value;
    const salary = parseFloat(document.getElementById('income-salary').value || '0');
    const bonus = parseFloat(document.getElementById('income-bonus').value || '0');

    let valid = true;
    setError('field-month', null);
    setError('field-salary', null);
    setError('field-bonus', null);

    if (!month) { setError('field-month', 'Elegí un mes.'); valid = false; }
    if (salary < 0 || isNaN(salary)) { setError('field-salary', 'No puede ser negativo.'); valid = false; }
    if (bonus < 0 || isNaN(bonus)) { setError('field-bonus', 'No puede ser negativo.'); valid = false; }
    if (salary === 0 && bonus === 0) { setError('field-salary', 'Cargá al menos un monto.'); valid = false; }

    if (!valid) return;

    addIncome({ month, salary, bonus });
    showToast('Ingreso guardado.');
    editingId = null;
    renderIncome();
  });

  container.querySelectorAll('[data-edit-income]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-edit-income');
      const income = incomes.find((i) => i.id === id);
      if (!income) return;
      document.getElementById('income-month').value = income.month;
      document.getElementById('income-salary').value = income.salary;
      document.getElementById('income-bonus').value = income.bonus;
      document.getElementById('income-submit').textContent = 'Actualizar ingreso';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  container.querySelectorAll('[data-delete-income]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-delete-income');
      if (!confirm('¿Borrar este ingreso?')) return;
      deleteIncome(id);
      showToast('Ingreso borrado.');
      renderIncome();
    });
  });
}
