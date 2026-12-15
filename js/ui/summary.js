import {
  getData, currentMonthKey, monthSummary, plannedRepartition,
  activeGoal, pastGoals, goalProgress, updateSettings, addMovement,
  lifeExpenseBreakdown, goalTimeline, daysSinceLastMovement, weekSummary
} from '../state.js';
import { formatMoney, formatMonthLabel, escapeHtml, todayISO } from '../format.js';
import { openGoalModal } from './goal-form.js';
import { renderGoalTimelineChart } from '../charts.js';
import { getInsights } from '../insights.js';
import { showToast } from './toast.js';

const container = document.getElementById('summary-content');
let sliderLiveValue = null;

const LAST_SEEN_MONTH_KEY = 'finanzas-tiki-last-seen-month';
let monthCloseFor = null;
let monthCloseChecked = false;
let monthCloseDismissed = false;
let surplusHandled = false;
let inactivityDismissed = false;

function checkMonthClose(month) {
  if (monthCloseChecked) return;
  monthCloseChecked = true;
  let lastSeen = null;
  try { lastSeen = localStorage.getItem(LAST_SEEN_MONTH_KEY); } catch (err) { /* no crítico */ }
  if (lastSeen && lastSeen !== month) monthCloseFor = lastSeen;
  try { localStorage.setItem(LAST_SEEN_MONTH_KEY, month); } catch (err) { /* no crítico */ }
}

export function renderSummary() {
  const month = currentMonthKey();
  checkMonthClose(month);
  const summary = monthSummary(month);
  const plan = plannedRepartition(month);
  const goal = activeGoal();
  const progress = goal ? goalProgress(goal) : null;
  const past = pastGoals();
  const investPercent = sliderLiveValue ?? getData().settings.investPercent;
  const breakdown = lifeExpenseBreakdown(month);
  const timeline = goal ? goalTimeline(goal) : null;
  const insights = getInsights();
  const week = weekSummary();
  const inactivityDays = daysSinceLastMovement();

  const closeSummary = monthCloseFor ? monthSummary(monthCloseFor) : null;
  const closePlan = monthCloseFor ? plannedRepartition(monthCloseFor) : null;
  const showCloseBanner = !monthCloseDismissed && closeSummary && closeSummary.hasIncome;
  const surplus = showCloseBanner ? Math.max(0, closePlan.lifeAmount - closeSummary.life) : 0;

  const showInactivityBanner = !inactivityDismissed && inactivityDays !== null && inactivityDays >= 4;

  const leftToSpend = plan.lifeAmount - summary.life;
  const spentPct = plan.lifeAmount > 0 ? Math.min(100, (summary.life / plan.lifeAmount) * 100) : 100;
  const pctOf = (part, total) => (total > 0 ? Math.min(100, (part / total) * 100) : 0);
  const closeIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

  const buckets = [
    { key: 'life', label: 'Gastos de vida', real: summary.life, plan: plan.lifeAmount, show: true },
    { key: 'invest', label: 'Inversión', real: summary.invest, plan: plan.investAmount, show: true },
    { key: 'save', label: goal ? 'Ahorro para tu objetivo' : 'Ahorro', real: summary.save, plan: plan.saveAmount, show: !!goal || summary.save > 0 }
  ].filter((b) => b.show);

  container.innerHTML = `
    ${showInactivityBanner ? `
      <div class="card" id="inactivity-banner">
        <div class="row-top" style="align-items:flex-start">
          <p style="font-size:15px">Hace ${inactivityDays} días que no cargás nada. ¿Te olvidaste de anotar algo?</p>
          <button class="icon-btn" id="btn-dismiss-inactivity" aria-label="Cerrar aviso" type="button" style="margin:-10px -10px 0 0">${closeIcon}</button>
        </div>
        <button class="btn btn-secondary btn-small" id="btn-goto-register" type="button" style="margin-top:10px">Registrar ahora</button>
      </div>
    ` : ''}

    ${showCloseBanner ? `
      <div class="card" id="month-close-banner">
        <div class="row-top" style="align-items:center">
          <span class="card-title" style="margin:0">Cierre de ${formatMonthLabel(monthCloseFor)}</span>
          <button class="icon-btn" id="btn-dismiss-month-close" aria-label="Cerrar aviso" type="button" style="margin-right:-10px">${closeIcon}</button>
        </div>
        <div class="chart-legend-list">
          <div class="chart-legend-row"><span class="dot" style="background:var(--cat-life)"></span><span class="name">Gastos de vida</span><span class="pct">${formatMoney(closeSummary.life)} de ${formatMoney(closePlan.lifeAmount)}</span></div>
          <div class="chart-legend-row"><span class="dot" style="background:var(--cat-invest)"></span><span class="name">Inversión</span><span class="pct">${formatMoney(closeSummary.invest)} de ${formatMoney(closePlan.investAmount)}</span></div>
          <div class="chart-legend-row"><span class="dot" style="background:var(--cat-save)"></span><span class="name">Ahorro</span><span class="pct">${formatMoney(closeSummary.save)} de ${formatMoney(closePlan.saveAmount)}</span></div>
        </div>
        ${surplus > 0 ? `
          <p style="font-size:15px; margin:14px 0 12px">
            Te sobraron ${formatMoney(surplus)} de lo planificado para gastos de vida. ¿Qué querés hacer con eso?
          </p>
          ${surplusHandled ? `
            <p class="caption">Listo, ya lo moviste.</p>
          ` : `
            <div class="btn-block-row">
              <button class="btn btn-secondary btn-small" id="btn-surplus-invest" type="button">Pasar a inversión</button>
              ${goal ? `<button class="btn btn-secondary btn-small" id="btn-surplus-goal" type="button">Pasar al objetivo</button>` : ''}
            </div>
          `}
        ` : ''}
      </div>
    ` : ''}

    ${summary.hasIncome ? `
      <div class="card">
        <div class="hero-label">Te queda para gastar</div>
        <div class="hero-value ${leftToSpend < 0 ? 'is-negative' : ''}">${formatMoney(leftToSpend)}</div>
        <div class="caption">de ${formatMoney(plan.lifeAmount)} para gastos de vida este mes</div>
        <div class="track"><span style="width:${spentPct}%; background:${leftToSpend < 0 ? 'var(--danger)' : 'var(--accent)'}"></span></div>
        <div class="hero-foot">
          <span>Ingreso ${formatMoney(summary.income)}</span>
          <span>Gastaste ${formatMoney(summary.life)}</span>
        </div>
      </div>

      <div class="section-title">Reparto del mes</div>
      <div class="card card-flush">
        ${buckets.map((b) => `
          <div class="row">
            <div class="row-icon" style="background:var(--cat-${b.key}-soft)"><span class="dot" style="background:var(--cat-${b.key})"></span></div>
            <div class="row-main">
              <div class="row-top">
                <span class="row-title">${b.label}</span>
                <span class="row-value">${formatMoney(b.real)}</span>
              </div>
              <div class="row-sub">${b.plan > 0 ? `de ${formatMoney(b.plan)} planificado` : 'sin monto planificado'}</div>
              ${b.plan > 0 ? `<div class="track is-thin"><span style="width:${pctOf(b.real, b.plan)}%; background:var(--cat-${b.key})"></span></div>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
      ${plan.shortfall > 0 ? `
        <div class="goal-warning" style="margin:-4px 0 14px">Con este ingreso no llegás a la cuota del objetivo: faltan ${formatMoney(plan.shortfall)} por mes.</div>
      ` : ''}
    ` : `
      <div class="card">
        <div class="empty-state">
          <p>Cargá tu ingreso de ${formatMonthLabel(month)} para ver cuánto te queda para gastar.</p>
          <button class="btn btn-primary" id="btn-goto-income" type="button">Cargar ingreso</button>
        </div>
      </div>
    `}

    <div class="section-title">Esta semana</div>
    ${week.hasMovements ? `
      <div class="summary-grid is-3" style="margin-bottom:14px">
        <div class="summary-stat cat-life">
          <div class="label">Vida</div>
          <div class="value">${formatMoney(week.life)}</div>
        </div>
        <div class="summary-stat cat-invest">
          <div class="label">Inversión</div>
          <div class="value">${formatMoney(week.invest)}</div>
        </div>
        <div class="summary-stat cat-save">
          <div class="label">Ahorro</div>
          <div class="value">${formatMoney(week.save)}</div>
        </div>
      </div>
    ` : `
      <div class="card"><p class="caption">Todavía no cargaste movimientos esta semana.</p></div>
    `}

    ${goal ? `
      <div class="section-title">Objetivo</div>
      <div class="card">
        <div class="goal-head">
          <span class="card-title" style="margin:0">${escapeHtml(goal.name)}</span>
          <span class="goal-pct">${progress.percent.toFixed(0)}%</span>
        </div>
        <div class="track"><span style="width:${progress.percent}%; background:var(--cat-save)"></span></div>
        <div class="row-top" style="margin-top:6px">
          <span class="caption">${formatMoney(progress.saved)} ahorrado</span>
          <span class="caption">${formatMoney(progress.targetARS)}</span>
        </div>
        <div class="goal-stats">
          <div>
            <div class="label">Falta</div>
            <div class="value">${formatMoney(progress.remaining)}</div>
          </div>
          <div>
            <div class="label">Por mes</div>
            <div class="value">${formatMoney(progress.monthlyQuota)}</div>
          </div>
        </div>
        <div class="caption" style="margin-top:10px">
          ${progress.isOverdue ? 'La fecha límite ya pasó.' : `Quedan ${progress.daysRemaining} días (${progress.monthsRemaining} ${progress.monthsRemaining === 1 ? 'mes' : 'meses'}).`}
        </div>
        ${timeline ? `
          <div class="chart-wrap" style="margin-top:14px"><canvas id="goal-canvas" aria-label="Evolución del objetivo"></canvas></div>
          <div class="caption">Línea punteada: el ritmo para llegar a tiempo. Barras: lo que ahorraste cada mes.</div>
        ` : ''}
        <button class="btn btn-ghost" id="btn-edit-goal" type="button" style="margin-top:6px">Editar objetivo</button>
      </div>
    ` : ''}

    ${insights.length > 0 ? `
      <div class="section-title">Para tener en cuenta</div>
      <div class="card card-flush">
        ${insights.map((text) => `
          <div class="row" style="align-items:flex-start">
            <div class="row-icon is-accent" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"></path><path d="M10 22h4"></path><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"></path></svg>
            </div>
            <div class="row-main" style="font-size:15px">${escapeHtml(text)}</div>
          </div>
        `).join('')}
      </div>
    ` : ''}

    <div class="section-title">Gastos de vida por categoría</div>
    <div class="card">
      ${breakdown.length === 0 ? `
        <p class="caption">Todavía no registraste gastos de vida este mes.</p>
      ` : `
        <div class="cat-bars">
          ${breakdown.map((item) => `
            <div class="cat-bar">
              <div class="cat-bar-top">
                <span>${escapeHtml(item.subcategory)}</span>
                <span class="amount">${formatMoney(item.amount)} · ${item.pct.toFixed(0)}%</span>
              </div>
              <div class="track is-thin"><span style="width:${item.pct}%; background:var(--cat-life)"></span></div>
            </div>
          `).join('')}
        </div>
      `}
    </div>

    <div class="section-title">Cuánto invertir</div>
    <div class="card">
      <div class="slider-row">
        <label for="invest-slider" style="font-size:15px">De tu ingreso mensual</label>
        <span class="slider-value">${investPercent}%</span>
      </div>
      <input type="range" id="invest-slider" min="0" max="100" step="1" value="${investPercent}">
      <div class="slider-caption">${plan.hasIncome ? `Este mes son ${formatMoney(plan.investAmount)}.` : 'Elegí qué parte de tu ingreso va a inversión.'}</div>
    </div>

    ${past.length > 0 ? `
      <details class="card">
        <summary class="card-title" style="cursor:pointer; margin:0">Objetivos anteriores (${past.length})</summary>
        ${past.map((g) => `
          <div class="goal-history-item">
            <span>${escapeHtml(g.name)}</span>
            <span class="badge ${g.status === 'completed' ? 'badge-completed' : 'badge-archived'}">
              ${g.status === 'completed' ? 'Cumplido' : 'Archivado'}
            </span>
          </div>
        `).join('')}
      </details>
    ` : ''}
  `;

  renderGoalTimelineChart(document.getElementById('goal-canvas'), timeline);

  const dismissInactivityBtn = document.getElementById('btn-dismiss-inactivity');
  if (dismissInactivityBtn) {
    dismissInactivityBtn.addEventListener('click', () => {
      inactivityDismissed = true;
      renderSummary();
    });
  }

  const gotoRegisterBtn = document.getElementById('btn-goto-register');
  if (gotoRegisterBtn) {
    gotoRegisterBtn.addEventListener('click', () => {
      document.querySelector('[data-tab-target="register"]').click();
    });
  }

  const dismissCloseBtn = document.getElementById('btn-dismiss-month-close');
  if (dismissCloseBtn) {
    dismissCloseBtn.addEventListener('click', () => {
      monthCloseDismissed = true;
      renderSummary();
    });
  }

  const surplusInvestBtn = document.getElementById('btn-surplus-invest');
  if (surplusInvestBtn) {
    surplusInvestBtn.addEventListener('click', async () => {
      surplusInvestBtn.disabled = true;
      await addMovement({
        date: todayISO(), amount: surplus, type: 'invest', subcategory: 'Otros',
        description: `Sobrante de gastos de vida de ${formatMonthLabel(monthCloseFor)}`
      });
      surplusHandled = true;
      showToast('Sobrante movido a Inversión.');
      renderSummary();
    });
  }

  const surplusGoalBtn = document.getElementById('btn-surplus-goal');
  if (surplusGoalBtn) {
    surplusGoalBtn.addEventListener('click', async () => {
      surplusGoalBtn.disabled = true;
      await addMovement({
        date: todayISO(), amount: surplus, type: 'save', subcategory: 'Aporte a Objetivo',
        description: `Sobrante de gastos de vida de ${formatMonthLabel(monthCloseFor)}`, goalId: goal.id
      });
      surplusHandled = true;
      showToast('Sobrante movido al objetivo.');
      renderSummary();
    });
  }

  const slider = document.getElementById('invest-slider');
  if (slider) {
    slider.addEventListener('input', (e) => {
      sliderLiveValue = Number(e.target.value);
      container.querySelector('.slider-value').textContent = `${sliderLiveValue}%`;
    });
    slider.addEventListener('change', (e) => {
      sliderLiveValue = null;
      updateSettings({ investPercent: Number(e.target.value) });
    });
  }

  const gotoIncomeBtn = document.getElementById('btn-goto-income');
  if (gotoIncomeBtn) {
    gotoIncomeBtn.addEventListener('click', () => {
      document.querySelector('[data-tab-target="income"]').click();
    });
  }

  const editGoalBtn = document.getElementById('btn-edit-goal');
  if (editGoalBtn) editGoalBtn.addEventListener('click', () => openGoalModal(goal));
}
