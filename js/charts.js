import { activeGoal, currentMonthKey, lifeExpenseBreakdown, goalTimeline } from './state.js';
import { formatMoney, formatMonthLabel } from './format.js';
import { CHART_PALETTE } from './categories.js';

const container = document.getElementById('charts-content');
let donutChart = null;
let goalChart = null;

function isDark() {
  const explicit = document.documentElement.getAttribute('data-theme');
  if (explicit) return explicit === 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function renderCharts() {
  const month = currentMonthKey();
  const breakdown = lifeExpenseBreakdown(month);
  const goal = activeGoal();
  const timeline = goal ? goalTimeline(goal) : null;

  container.innerHTML = `
    <div class="section-title mt-0">Gastos de vida por categoría · ${formatMonthLabel(month)}</div>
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
          <p>No tenés un objetivo activo. Creá uno desde Inicio para ver tu progreso acá.</p>
        </div>
      ` : `
        <div class="chart-wrap"><canvas id="goal-canvas"></canvas></div>
        <div class="field-hint" style="margin-top:10px">Línea punteada: ritmo necesario para llegar a tiempo. Barras: lo que ahorraste realmente cada mes.</div>
      `}
    </div>
  `;

  if (donutChart) { donutChart.destroy(); donutChart = null; }
  if (goalChart) { goalChart.destroy(); goalChart = null; }

  if (breakdown.length > 0) {
    const ctx = document.getElementById('donut-canvas');
    donutChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: breakdown.map((b) => b.subcategory),
        datasets: [{
          data: breakdown.map((b) => b.amount),
          backgroundColor: breakdown.map((_, i) => CHART_PALETTE[i % CHART_PALETTE.length]),
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (item) => `${item.label}: ${formatMoney(item.raw)}`
            }
          }
        }
      }
    });
  }

  if (goal && timeline) {
    const textColor = isDark() ? '#A6B0AC' : '#5B6663';
    const gridColor = isDark() ? '#2E3835' : '#DDE2E0';
    const ctx = document.getElementById('goal-canvas');
    goalChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: timeline.months.map((m) => formatMonthLabel(m).split(' ')[0].slice(0, 3)),
        datasets: [
          {
            type: 'line',
            label: 'Ritmo necesario',
            data: timeline.pace,
            borderColor: '#C99A3E',
            borderDash: [5, 4],
            pointRadius: 0,
            borderWidth: 2,
            fill: false,
            tension: 0
          },
          {
            type: 'bar',
            label: 'Ahorrado acumulado',
            data: timeline.actual,
            backgroundColor: '#2F4F4A',
            borderRadius: 4,
            maxBarThickness: 22
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12, font: { size: 11 } } },
          tooltip: {
            callbacks: { label: (item) => `${item.dataset.label}: ${formatMoney(item.raw)}` }
          }
        },
        scales: {
          x: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
          y: { ticks: { color: textColor, font: { size: 11 }, callback: (v) => formatMoney(v) }, grid: { color: gridColor } }
        }
      }
    });
  }
}
