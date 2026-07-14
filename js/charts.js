import { formatMoney, formatMonthLabel } from './format.js';
import { CHART_PALETTE } from './categories.js';

let donutChart = null;
let goalChart = null;
let portfolioChart = null;

function isDark() {
  const explicit = document.documentElement.getAttribute('data-theme');
  if (explicit) return explicit === 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function renderLifeBreakdownChart(canvasEl, breakdown) {
  if (donutChart) { donutChart.destroy(); donutChart = null; }
  if (!canvasEl || breakdown.length === 0) return;
  donutChart = new Chart(canvasEl, {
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
        tooltip: { callbacks: { label: (item) => `${item.label}: ${formatMoney(item.raw)}` } }
      }
    }
  });
}

export function renderGoalTimelineChart(canvasEl, timeline) {
  if (goalChart) { goalChart.destroy(); goalChart = null; }
  if (!canvasEl || !timeline) return;
  const textColor = isDark() ? '#A6B0AC' : '#5B6663';
  const gridColor = isDark() ? '#2E3835' : '#DDE2E0';
  goalChart = new Chart(canvasEl, {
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
        tooltip: { callbacks: { label: (item) => `${item.dataset.label}: ${formatMoney(item.raw)}` } }
      },
      scales: {
        x: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
        y: { ticks: { color: textColor, font: { size: 11 }, callback: (v) => formatMoney(v) }, grid: { color: gridColor } }
      }
    }
  });
}

export function renderPortfolioCompositionChart(canvasEl, items) {
  if (portfolioChart) { portfolioChart.destroy(); portfolioChart = null; }
  if (!canvasEl || items.length === 0) return;
  portfolioChart = new Chart(canvasEl, {
    type: 'doughnut',
    data: {
      labels: items.map((it) => it.label),
      datasets: [{
        data: items.map((it) => it.value),
        backgroundColor: items.map((_, i) => CHART_PALETTE[i % CHART_PALETTE.length]),
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (item) => `${item.label}: ${formatMoney(item.raw)}` } }
      }
    }
  });
}
