import { getData, deleteMovement, currentMonthKey } from '../state.js';
import { formatMoney, formatDateShort, formatMonthLabel } from '../format.js';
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

export function renderHistory() {
  const all = getData().movements;
  const filtered = all
    .filter((m) => filterMonth === 'all' || m.date.slice(0, 7) === filterMonth)
    .filter((m) => filterType === 'all' || m.type === filterType)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  const exportMonth = filterMonth === 'all' ? currentMonthKey() : filterMonth;

  container.innerHTML = `
    <div class="section-title mt-0">Historial</div>
    <div class="filter-row">
      <select id="filter-month">
        <option value="all">Todos los meses</option>
        ${monthOptions().map((m) => `<option value="${m}" ${m === filterMonth ? 'selected' : ''}>${m}</option>`).join('')}
      </select>
      <select id="filter-type">
        <option value="all">Todas las categorías</option>
        ${Object.entries(TYPES).map(([key, meta]) => `<option value="${key}" ${key === filterType ? 'selected' : ''}>${meta.label}</option>`).join('')}
      </select>
    </div>

    <div class="card" style="margin-top:0">
      <p class="text-muted" style="font-size:12.5px; margin-bottom:10px">Descargá un PDF con el resumen de ${formatMonthLabel(exportMonth)}.</p>
      <button class="btn btn-secondary" id="btn-export-pdf" type="button">Exportar PDF</button>
    </div>

    ${filtered.length === 0 ? `
      <div class="card">
        <div class="empty-state">
          <div class="icon">🗂️</div>
          <p>No hay movimientos que coincidan con el filtro.</p>
        </div>
      </div>
    ` : `
      <div class="card">
        ${filtered.map((m) => `
          <div class="list-item">
            <div class="list-item-main">
              <div class="list-item-title">${m.description || TYPES[m.type].label}</div>
              <div class="list-item-sub">
                <span class="cat-tag ${TYPES[m.type].className}">${m.subcategory}</span>
                <span style="margin-left:6px">${formatDateShort(m.date)}</span>
              </div>
            </div>
            <div class="list-item-amount amount">${formatMoney(m.amount)}</div>
            <div class="list-item-actions">
              <button class="icon-btn" data-edit-mv="${m.id}" aria-label="Editar" type="button">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              </button>
              <button class="icon-btn" data-delete-mv="${m.id}" aria-label="Borrar" type="button">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    `}
  `;

  document.getElementById('btn-export-pdf').addEventListener('click', async () => {
    const btn = document.getElementById('btn-export-pdf');
    btn.disabled = true;
    btn.textContent = 'Generando…';
    try {
      await exportMonthlyPDF(exportMonth);
    } catch (err) {
      showToast('No se pudo generar el PDF.', 'error');
    }
    btn.disabled = false;
    btn.textContent = 'Exportar PDF';
  });

  document.getElementById('filter-month').addEventListener('change', (e) => {
    filterMonth = e.target.value;
    renderHistory();
  });
  document.getElementById('filter-type').addEventListener('change', (e) => {
    filterType = e.target.value;
    renderHistory();
  });

  container.querySelectorAll('[data-edit-mv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-edit-mv');
      const mv = all.find((m) => m.id === id);
      if (!mv) return;
      openConfirmModal({ initial: mv, editingId: id, onSaved: () => renderHistory() });
    });
  });

  container.querySelectorAll('[data-delete-mv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-delete-mv');
      if (!confirm('¿Borrar este movimiento?')) return;
      deleteMovement(id);
      showToast('Movimiento borrado.');
      renderHistory();
    });
  });
}
