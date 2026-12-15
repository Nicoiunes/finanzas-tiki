import { formatMoney, formatMonthLabel } from './format.js';

let goalChart = null;

// Toma los colores de las variables CSS, así sigue al modo claro u oscuro.
function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function renderGoalTimelineChart(canvasEl, timeline) {
  if (goalChart) { goalChart.destroy(); goalChart = null; }
  if (!canvasEl || !timeline) return;
  const textColor = cssVar('--text-muted');
  const gridColor = cssVar('--border');
  const font = { family: cssVar('--font-sans') || 'system-ui', size: 12 };
  goalChart = new Chart(canvasEl, {
    type: 'bar',
    data: {
      labels: timeline.months.map((m) => formatMonthLabel(m).split(' ')[0].slice(0, 3)),
      datasets: [
        {
          type: 'line',
          label: 'Ritmo necesario',
          data: timeline.pace,
          borderColor: cssVar('--accent'),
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
          backgroundColor: cssVar('--cat-save'),
          borderRadius: 6,
          maxBarThickness: 22
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12, font } },
        tooltip: { callbacks: { label: (item) => `${item.dataset.label}: ${formatMoney(item.raw)}` } }
      },
      scales: {
        x: { ticks: { color: textColor, font }, grid: { display: false } },
        y: { ticks: { color: textColor, font, callback: (v) => formatMoney(v) }, grid: { color: gridColor } }
      }
    }
  });
}
