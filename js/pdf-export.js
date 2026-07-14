import { jsPDF } from 'https://esm.sh/jspdf@2.5.2';
import {
  getIncomeForMonth, monthSummary, lifeExpenseBreakdown, activeGoal, goalProgress,
  movementsForMonth, portfolioSummary
} from './state.js';
import { formatMoney, formatMonthLabel, formatDateShort } from './format.js';

const COLORS = {
  accent: [47, 79, 74],
  life: [196, 87, 75],
  invest: [58, 110, 165],
  save: [201, 154, 62],
  text: [27, 35, 32],
  muted: [91, 102, 99]
};

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN = 16;

export function exportMonthlyPDF(month) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = MARGIN;

  function ensureSpace(height) {
    if (y + height > PAGE_HEIGHT - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
  }

  function sectionTitle(text) {
    ensureSpace(10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...COLORS.muted);
    doc.text(text.toUpperCase(), MARGIN, y);
    y += 7;
  }

  function row(label, value, opts = {}) {
    ensureSpace(7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...(opts.labelColor || COLORS.text));
    doc.text(label, MARGIN, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(opts.valueColor || COLORS.text));
    doc.text(value, PAGE_WIDTH - MARGIN, y, { align: 'right' });
    y += 7;
  }

  // Header
  doc.setFillColor(...COLORS.accent);
  doc.rect(0, 0, PAGE_WIDTH, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Finanzas Tiki', MARGIN, 14);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`Resumen de ${formatMonthLabel(month)}`, MARGIN, 22);
  y = 38;

  const income = getIncomeForMonth(month);
  const summary = monthSummary(month);
  const breakdown = lifeExpenseBreakdown(month);
  const goal = activeGoal();
  const progress = goal ? goalProgress(goal) : null;
  const portfolio = portfolioSummary();
  const movements = movementsForMonth(month).sort((a, b) => a.date.localeCompare(b.date));

  sectionTitle('Resumen del mes');
  row('Ingreso', income ? formatMoney(income.salary + income.bonus) : 'Sin cargar');
  row('Gastos de vida', formatMoney(summary.life), { valueColor: COLORS.life });
  row('Ahorrado', formatMoney(summary.save), { valueColor: COLORS.save });
  row('Portafolio (valor actual)', formatMoney(portfolio.marketValue), { valueColor: COLORS.invest });
  y += 4;

  if (breakdown.length > 0) {
    sectionTitle('Gastos de vida por categoría');
    breakdown.forEach((item) => {
      ensureSpace(7);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(...COLORS.text);
      doc.text(item.subcategory, MARGIN, y);
      doc.setTextColor(...COLORS.muted);
      doc.text(`${item.pct.toFixed(0)}%`, PAGE_WIDTH - MARGIN - 30, y, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLORS.text);
      doc.text(formatMoney(item.amount), PAGE_WIDTH - MARGIN, y, { align: 'right' });
      y += 7;
    });
    y += 4;
  }

  if (goal && progress) {
    sectionTitle('Objetivo activo');
    ensureSpace(8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...COLORS.text);
    doc.text(goal.name, MARGIN, y);
    y += 7;
    row('Ahorrado', formatMoney(progress.saved));
    row('Meta', formatMoney(progress.targetARS));
    row('Falta', formatMoney(progress.remaining));
    row('Cuota mensual necesaria', formatMoney(progress.monthlyQuota));
    y += 4;
  }

  sectionTitle(`Movimientos (${movements.length})`);
  if (movements.length === 0) {
    ensureSpace(7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.muted);
    doc.text('No se registraron movimientos este mes.', MARGIN, y);
    y += 7;
  } else {
    movements.forEach((m) => {
      ensureSpace(8);
      const dotColor = COLORS[m.type] || COLORS.text;
      doc.setFillColor(...dotColor);
      doc.circle(MARGIN + 1, y - 1.3, 1, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.text);
      doc.text(formatDateShort(m.date), MARGIN + 5, y);
      doc.text(m.subcategory, MARGIN + 28, y);
      if (m.description) {
        doc.setTextColor(...COLORS.muted);
        doc.text(m.description, MARGIN + 62, y, { maxWidth: 68 });
      }
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLORS.text);
      doc.text(formatMoney(m.amount), PAGE_WIDTH - MARGIN, y, { align: 'right' });
      y += 7;
    });
  }

  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);
    doc.text(`Finanzas Tiki · Generado el ${new Date().toLocaleDateString('es-AR')}`, MARGIN, PAGE_HEIGHT - 8);
    doc.text(`Página ${i} de ${pageCount}`, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 8, { align: 'right' });
  }

  doc.save(`finanzas-tiki-${month}.pdf`);
}
