import { addMovement, currentMonthKey, monthSummary, plannedRepartition } from '../state.js';
import { formatMoney } from '../format.js';
import { mountMovementForm } from './movement-form.js';
import { showToast } from './toast.js';

const container = document.getElementById('register-content');

function leftToSpendCard() {
  const month = currentMonthKey();
  const plan = plannedRepartition(month);
  if (!plan.hasIncome) {
    return `
      <div class="card">
        <div class="row-sub mt-0">Cargá tu ingreso del mes en la pestaña Ingresos y acá vas a ver cuánto te queda para gastar.</div>
      </div>
    `;
  }
  const spent = monthSummary(month).life;
  const left = plan.lifeAmount - spent;
  const pct = plan.lifeAmount > 0 ? Math.min(100, (spent / plan.lifeAmount) * 100) : 100;
  return `
    <div class="card">
      <div class="row-top">
        <span class="caption">Te quedan para gastos de vida</span>
        <span class="row-value ${left < 0 ? 'text-danger' : ''}" style="${left < 0 ? 'color:var(--danger)' : ''}">${formatMoney(left)}</span>
      </div>
      <div class="track is-thin"><span style="width:${pct}%; background:var(--cat-life)"></span></div>
    </div>
  `;
}

export function renderRegister() {
  container.innerHTML = `
    <div id="register-form"></div>
    <div style="margin-top:14px">${leftToSpendCard()}</div>
  `;

  mountMovementForm(document.getElementById('register-form'), {
    idPrefix: 'reg',
    onSubmit(payload) {
      addMovement(payload);
      showToast('Movimiento guardado.');
    }
  });
}
