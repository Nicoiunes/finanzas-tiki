import { getData, currentMonthKey } from '../state.js';
import { formatMoney, formatMonthLabel, todayISO, escapeHtml } from '../format.js';
import { TYPES } from '../categories.js';
import { openConfirmModal } from './confirm-card.js';
import { showToast } from './toast.js';
import { exportMonthlyPDF } from '../pdf-export.js';

const container = document.getElementById('history-content');
let filterMonth = 'all';
let filterType = 'all';

function monthOptions() {
  const months = new Set(getData().movements.map((m) => m.date.slice(0, 7)));
  months.add(currentMonthKey());
  return [...months].sort().reverse();
}

const SHORT_TYPE = { life: 'Vida', invest: 'Inversión', save: 'Ahorro' };

function dayLabel(dateStr) {
  const today = todayISO();
  const d = new Date(`${dateStr}T00:00:00`);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yISO = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  if (dateStr === today) return 'Hoy';
  if (dateStr === yISO) return 'Ayer';
  const label = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'short' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function renderHistory() {
  const all = getData().movements;
  const filtered = all
    .filter((m) => filterMonth === 'all' || m.date.slice(0, 7) === filterMonth)
    .filter((m) => filterType === 'all' || m.type === filterType)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  const exportMonth = filterMonth === 'all' ? currentMonthKey() : filterMonth;

  const groups = [];
  filtered.forEach((m) => {
    const last = groups[groups.length - 1];
    if (last && last.date === m.date) last.items.push(m);
    else groups.push({ date: m.date, items: [m] });
  });

  container.innerHTML = `
    <div class="row-top" style="align-items:center; margin:0 0 12px">
      <label class="sr-only" for="filter-month">Mes</label>
      <select id="filter-month" class="month-select">
        <option value="all">Todos los meses</option>
        ${monthOptions().map((m) => `<option value="${m}" ${m === filterMonth ? 'selected' : ''}>${formatMonthLabel(m)}</option>`).join('')}
      </select>
      <button class="icon-btn icon-btn-filled icon-btn-accent" id="btn-export-pdf" type="button" aria-label="Descargar PDF de ${formatMonthLabel(exportMonth)}" title="Descargar PDF de ${formatMonthLabel(exportMonth)}">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"></path><path d="M7 10l5 5 5-5"></path><path d="M5 21h14"></path></svg>
      </button>
    </div>

    <div class="segmented" id="filter-type" role="group" aria-label="Filtrar por tipo" style="margin-bottom:6px">
      <button type="button" data-filter="all" class="${filterType === 'all' ? 'is-active' : ''}" aria-pressed="${filterType === 'all'}">Todos</button>
      ${Object.keys(TYPES).map((key) => `
        <button type="button" data-filter="${key}" class="${key === filterType ? 'is-active' : ''}" aria-pressed="${key === filterType}">${SHORT_TYPE[key]}</button>
      `).join('')}
    </div>

    ${filtered.length === 0 ? `
      <div class="card" style="margin-top:14px">
        <div class="empty-state">
          <p>No hay movimientos para mostrar.</p>
        </div>
      </div>
    ` : `
      ${groups.map((g) => `
        <div class="day-head">
          <span>${dayLabel(g.date)}</span>
          <span class="amount">${formatMoney(g.items.reduce((s, m) => s + m.amount, 0))}</span>
        </div>
        <div class="card card-flush" style="margin-bottom:0">
          ${g.items.map((m) => `
            <button class="row" data-edit-mv="${m.id}" type="button" aria-label="Editar ${escapeHtml(m.description || m.subcategory)}, ${formatMoney(m.amount)}">
              <div class="row-icon is-round" style="background:var(--cat-${m.type})" aria-hidden="true">${escapeHtml((m.subcategory || '?').charAt(0))}</div>
              <div class="row-main">
                <div class="row-top">
                  <span class="row-title" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap">${escapeHtml(m.description || m.subcategory)}</span>
                  <span class="row-value">${formatMoney(m.amount)}</span>
                </div>
                <div class="row-sub">${escapeHtml(m.subcategory)} · ${TYPES[m.type].label}</div>
              </div>
            </button>
          `).join('')}
        </div>
      `).join('')}
      <p class="footnote">Tocá un movimiento para editarlo o borrarlo.</p>
    `}
  `;

  document.getElementById('btn-export-pdf').addEventListener('click', async () => {
    const btn = document.getElementById('btn-export-pdf');
    btn.disabled = true;
    showToast('Generando el PDF…');
    try {
      await exportMonthlyPDF(exportMonth);
    } catch (err) {
      showToast('No se pudo generar el PDF.', 'error');
    }
    btn.disabled = false;
  });

  document.getElementById('filter-month').addEventListener('change', (e) => {
    filterMonth = e.target.value;
    renderHistory();
  });
  container.querySelectorAll('#filter-type [data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      filterType = btn.getAttribute('data-filter');
      renderHistory();
    });
  });

  container.querySelectorAll('[data-edit-mv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-edit-mv');
      const mv = all.find((m) => m.id === id);
      if (!mv) return;
      openConfirmModal({ initial: mv, editingId: id, onSaved: () => renderHistory() });
    });
  });
}
