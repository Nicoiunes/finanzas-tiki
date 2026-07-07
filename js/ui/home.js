import {
  getData, currentMonthKey, monthSummary, plannedRepartition,
  activeGoal, pastGoals, goalProgress, updateSettings
} from '../state.js';
import { formatMoney, formatMonthLabel } from '../format.js';
import { openGoalModal } from './goal-form.js';

const container = document.getElementById('home-content');
let sliderLiveValue = null;

export function renderHome() {
  const month = currentMonthKey();
  const summary = monthSummary(month);
  const plan = plannedRepartition(month);
  const goal = activeGoal();
  const progress = goal ? goalProgress(goal) : null;
  const past = pastGoals();
  const investPercent = sliderLiveValue ?? getData().settings.investPercent;

  container.innerHTML = `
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
