import {
  getData, currentMonthKey, monthSummary, plannedRepartition,
  activeGoal, pastGoals, goalProgress, updateSettings, addMovement,
  lifeExpenseBreakdown, goalTimeline, daysSinceLastMovement, weekSummary
} from '../state.js';
import { formatMoney, formatMonthLabel, escapeHtml, todayISO } from '../format.js';
import { CHART_PALETTE } from '../categories.js';
import { openGoalModal } from './goal-form.js';
import { renderLifeBreakdownChart, renderGoalTimelineChart } from '../charts.js';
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

  container.innerHTML = `
    ${showInactivityBanner ? `
      <div class="card" id="inactivity-banner">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px">
          <p style="font-size:13.5px; margin:0">⏰ Hace ${inactivityDays} días que no cargás nada — ¿te olvidaste de anotar algo?</p>
          <button class="icon-btn" id="btn-dismiss-inactivity" aria-label="Cerrar" type="button">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <button class="btn btn-secondary" id="btn-goto-register" type="button" style="margin-top:12px">Registrar ahora</button>
      </div>
    ` : ''}

    ${showCloseBanner ? `
      <div class="card" id="month-close-banner">
        <div class="card-title" style="display:flex; justify-content:space-between; align-items:center">
          <span>Cierre de ${formatMonthLabel(monthCloseFor)}</span>
          <button class="icon-btn" id="btn-dismiss-month-close" aria-label="Cerrar" type="button">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div class="chart-legend-list">
          <div class="chart-legend-row"><span class="dot" style="background:var(--cat-life)"></span><span class="name">Gastos de vida</span><span class="pct">${formatMoney(closeSummary.life)} <span class="text-faint">/ ${formatMoney(closePlan.lifeAmount)} plan.</span></span></div>
          <div class="chart-legend-row"><span class="dot" style="background:var(--cat-invest)"></span><span class="name">Inversión</span><span class="pct">${formatMoney(closeSummary.invest)} <span class="text-faint">/ ${formatMoney(closePlan.investAmount)} plan.</span></span></div>
          <div class="chart-legend-row"><span class="dot" style="background:var(--cat-save)"></span><span class="name">Ahorro</span><span class="pct">${formatMoney(closeSummary.save)} <span class="text-faint">/ ${formatMoney(closePlan.saveAmount)} plan.</span></span></div>
        </div>
        ${surplus > 0 ? `
          <div class="divider-label">Sobrante de gastos de vida</div>
          <p style="font-size:13.5px; margin:0 0 12px">
            Te sobraron ${formatMoney(surplus)} de lo planificado para gastos de vida. ¿Qué querés hacer con eso?
          </p>
          ${surplusHandled ? `
            <p class="text-muted" style="font-size:13px; margin:0">✓ Ya lo moviste.</p>
          ` : `
            <div class="btn-block-row">
              <button class="btn btn-secondary" id="btn-surplus-invest" type="button">Mover a Inversión</button>
              ${goal ? `<button class="btn btn-secondary" id="btn-surplus-goal" type="button">Mover al objetivo</button>` : ''}
            </div>
          `}
        ` : ''}
      </div>
    ` : ''}

    <div class="section-title mt-0">Este mes · ${formatMonthLabel(month)}</div>
    ${summary.hasIncome ? `
      <div class="card">
        <div class="card-title">Resumen real</div>
        <div class="summary-grid">
          <div class="summary-stat">
            <div class="label">Ingreso</div>
            <div class="value amount">${formatMoney(summary.income)}</div>
          </div>
          <div class="summary-stat cat-life">
            <div class="label">Gastos de vida</div>
            <div class="value amount">${formatMoney(summary.life)}</div>
          </div>
          <div class="summary-stat cat-invest">
            <div class="label">Invertido</div>
            <div class="value amount">${formatMoney(summary.invest)}</div>
          </div>
          <div class="summary-stat cat-save">
            <div class="label">Ahorrado</div>
            <div class="value amount">${formatMoney(summary.save)}</div>
          </div>
        </div>
      </div>
    ` : `
      <div class="card">
        <div class="empty-state">
          <div class="icon">💰</div>
          <p>Todavía no cargaste tu ingreso de este mes.</p>
          <button class="btn btn-primary" id="btn-goto-income" type="button">Cargar ingreso</button>
        </div>
      </div>
    `}

    <div class="section-title">Esta semana</div>
    <div class="card">
      ${week.hasMovements ? `
        <div class="summary-grid" style="grid-template-columns:1fr 1fr 1fr">
          <div class="summary-stat cat-life">
            <div class="label">Vida</div>
            <div class="value amount">${formatMoney(week.life)}</div>
          </div>
          <div class="summary-stat cat-invest">
            <div class="label">Inversión</div>
            <div class="value amount">${formatMoney(week.invest)}</div>
          </div>
          <div class="summary-stat cat-save">
            <div class="label">Ahorro</div>
            <div class="value amount">${formatMoney(week.save)}</div>
          </div>
        </div>
      ` : `
        <p class="text-muted" style="font-size:13.5px; margin:0">Todavía no cargaste movimientos esta semana.</p>
      `}
    </div>

    <div class="section-title">Insights</div>
    <div class="card">
      ${insights.length === 0 ? `
        <div class="empty-state" style="padding:20px">
          <div class="icon">💡</div>
          <p>Los insights van a aparecer acá a medida que cargues más meses.</p>
        </div>
      ` : `
        <div class="chart-legend-list">
          ${insights.map((text) => `<div style="font-size:13.5px; line-height:1.5">💡&nbsp; ${escapeHtml(text)}</div>`).join('')}
        </div>
      `}
    </div>

    <div class="section-title">Reparto planificado</div>
    <div class="card">
      <div class="slider-row">
        <span class="text-muted" style="font-size:13px">Inversión</span>
        <span class="slider-value">${investPercent}%</span>
      </div>
      <input type="range" id="invest-slider" min="25" max="30" step="1" value="${investPercent}">
      <div class="slider-caption">Entre 25% y 30% de tu ingreso mensual.</div>

      ${plan.hasIncome ? `
        <div class="repartition-bars">
          <span style="width:${(plan.lifeAmount / plan.incomeTotal) * 100 || 0}%; background:var(--cat-life)"></span>
          <span style="width:${(plan.investAmount / plan.incomeTotal) * 100 || 0}%; background:var(--cat-invest)"></span>
          <span style="width:${(plan.saveAmount / plan.incomeTotal) * 100 || 0}%; background:var(--cat-save)"></span>
        </div>
        <div class="repartition-legend">
          <span><span class="dot" style="background:var(--cat-life)"></span>Vida ${formatMoney(plan.lifeAmount)}</span>
          <span><span class="dot" style="background:var(--cat-invest)"></span>Inversión ${formatMoney(plan.investAmount)}</span>
          <span><span class="dot" style="background:var(--cat-save)"></span>Ahorro ${formatMoney(plan.saveAmount)}</span>
        </div>
        ${plan.shortfall > 0 ? `
          <div class="goal-warning">Al ritmo actual no llegás a la cuota necesaria del objetivo: faltan ${formatMoney(plan.shortfall)} más por mes.</div>
        ` : ''}
      ` : `<div class="field-hint">Cargá tu ingreso del mes para ver el reparto en pesos.</div>`}
    </div>

    <div class="section-title">Objetivo</div>
    ${goal ? `
      <div class="card">
        <div class="card-title">${goal.name}</div>
        <div class="goal-progress-track">
          <div class="goal-progress-fill" style="width:${progress.percent}%"></div>
        </div>
        <div class="goal-meta-row">
          <span>${formatMoney(progress.saved)} ahorrado</span>
          <span>${formatMoney(progress.targetARS)}</span>
        </div>
        <div class="goal-stats">
          <div class="summary-stat">
            <div class="label">Falta</div>
            <div class="value amount">${formatMoney(progress.remaining)}</div>
          </div>
          <div class="summary-stat">
            <div class="label">Cuota mensual necesaria</div>
            <div class="value amount">${formatMoney(progress.monthlyQuota)}</div>
          </div>
        </div>
        <div class="field-hint" style="margin-top:10px">
          ${progress.isOverdue ? 'La fecha límite ya pasó.' : `${progress.daysRemaining} días restantes (${progress.monthsRemaining} ${progress.monthsRemaining === 1 ? 'mes' : 'meses'})`}
        </div>
        <button class="btn btn-ghost" id="btn-edit-goal" type="button" style="margin-top:14px">Editar objetivo</button>
      </div>
    ` : `
      <div class="card">
        <div class="empty-state">
          <div class="icon">🎯</div>
          <p>No tenés un objetivo activo todavía. Creá uno para empezar a hacer seguimiento.</p>
          <button class="btn btn-primary" id="btn-new-goal" type="button">Crear objetivo</button>
        </div>
      </div>
    `}

    <div class="section-title">Gastos de vida por categoría · ${formatMonthLabel(month)}</div>
    <div class="card">
      ${breakdown.length === 0 ? `
        <div class="empty-state">
          <div class="icon">🍩</div>
          <p>Todavía no registraste gastos de vida este mes.</p>
        </div>
      ` : `
        <div class="chart-wrap"><canvas id="donut-canvas"></canvas></div>
        <div class="chart-legend-list">
          ${breakdown.map((item, idx) => `
            <div class="chart-legend-row">
              <span class="dot" style="background:${CHART_PALETTE[idx % CHART_PALETTE.length]}"></span>
              <span class="name">${item.subcategory}</span>
              <span class="pct">${item.pct.toFixed(0)}%</span>
            </div>
          `).join('')}
        </div>
      `}
    </div>

    <div class="section-title">Evolución del objetivo</div>
    <div class="card">
      ${!goal ? `
        <div class="empty-state">
          <div class="icon">🎯</div>
          <p>No tenés un objetivo activo. Creá uno para ver tu progreso acá.</p>
        </div>
      ` : `
        <div class="chart-wrap"><canvas id="goal-canvas"></canvas></div>
        <div class="field-hint" style="margin-top:10px">Línea punteada: ritmo necesario para llegar a tiempo. Barras: lo que ahorraste realmente cada mes.</div>
      `}
    </div>

    ${past.length > 0 ? `
      <details class="card">
        <summary class="card-title" style="cursor:pointer">Objetivos anteriores (${past.length})</summary>
        ${past.map((g) => `
          <div class="goal-history-item">
            <span>${g.name}</span>
            <span class="badge ${g.status === 'completed' ? 'badge-completed' : 'badge-archived'}">
              ${g.status === 'completed' ? 'Cumplido' : 'Archivado'}
            </span>
          </div>
        `).join('')}
      </details>
    ` : ''}
  `;

  renderLifeBreakdownChart(document.getElementById('donut-canvas'), breakdown);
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

  const newGoalBtn = document.getElementById('btn-new-goal');
  if (newGoalBtn) newGoalBtn.addEventListener('click', () => openGoalModal(null));

  const editGoalBtn = document.getElementById('btn-edit-goal');
  if (editGoalBtn) editGoalBtn.addEventListener('click', () => openGoalModal(goal));
}
