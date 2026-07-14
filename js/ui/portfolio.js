import {
  portfolioPositions, portfolioSummary, positionMarketValueARS, positionCostBasisARS,
  getOrCreatePosition, updatePositionPrice, recordPortfolioTrade
} from '../state.js';
import { formatMoney, todayISO, escapeHtml } from '../format.js';
import { renderPortfolioCompositionChart } from '../charts.js';
import { showToast } from './toast.js';

const container = document.getElementById('portfolio-content');
let editingPriceId = null;

export function renderPortfolio() {
  const summary = portfolioSummary();
  const positions = summary.positions;

  container.innerHTML = `
    <div class="section-title mt-0">Portafolio</div>
    ${positions.length === 0 ? `
      <div class="card">
        <div class="empty-state">
          <div class="icon">📈</div>
          <p>Todavía no cargaste ninguna posición. Registrá tu primera compra para empezar a hacer seguimiento.</p>
          <button class="btn btn-primary" id="btn-new-trade" type="button">Nueva operación</button>
        </div>
      </div>
    ` : `
      <div class="card">
        <div class="card-title">Valor total</div>
        <div class="summary-grid">
          <div class="summary-stat">
            <div class="label">Valor de mercado</div>
            <div class="value amount">${formatMoney(summary.marketValue)}</div>
          </div>
          <div class="summary-stat ${summary.gain >= 0 ? 'cat-save' : 'cat-life'}">
            <div class="label">Ganancia / Pérdida</div>
            <div class="value amount">${summary.gain >= 0 ? '+' : ''}${formatMoney(summary.gain)} (${summary.gainPct.toFixed(1)}%)</div>
          </div>
        </div>
      </div>

      <div class="section-title">Composición</div>
      <div class="card">
        <div class="chart-wrap" style="height:220px"><canvas id="portfolio-canvas"></canvas></div>
        <div class="chart-legend-list">
          ${positions.map((p) => {
            const value = positionMarketValueARS(p);
            const pct = summary.marketValue > 0 ? (value / summary.marketValue) * 100 : 0;
            return `
              <div class="chart-legend-row">
                <span class="dot" style="background:var(--cat-invest)"></span>
                <span class="name">${escapeHtml(p.ticker)}</span>
                <span class="pct">${pct.toFixed(0)}%</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="section-title">Posiciones</div>
      ${positions.map((p) => renderPositionCard(p)).join('')}

      <button class="btn btn-primary" id="btn-new-trade" type="button" style="margin-top:4px">Nueva operación</button>
    `}
  `;

  if (positions.length > 0) {
    renderPortfolioCompositionChart(
      document.getElementById('portfolio-canvas'),
      positions.map((p) => ({ label: p.ticker, value: positionMarketValueARS(p) }))
    );
  }

  const newTradeBtn = document.getElementById('btn-new-trade');
  if (newTradeBtn) newTradeBtn.addEventListener('click', () => openTradeModal());

  document.querySelectorAll('[data-edit-price]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingPriceId = btn.getAttribute('data-edit-price');
      renderPortfolio();
    });
  });

  document.querySelectorAll('[data-save-price]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-save-price');
      const input = document.getElementById(`price-input-${id}`);
      const value = parseFloat(input.value);
      if (!value || value <= 0) { showToast('El precio debe ser mayor a cero.', 'error'); return; }
      editingPriceId = null;
      await updatePositionPrice(id, value);
      showToast('Precio actualizado.');
    });
  });

  document.querySelectorAll('[data-cancel-price]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingPriceId = null;
      renderPortfolio();
    });
  });

  document.querySelectorAll('[data-trade-position]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openTradeModal(btn.getAttribute('data-trade-position'));
    });
  });
}

function renderPositionCard(p) {
  const marketValue = positionMarketValueARS(p);
  const costBasis = positionCostBasisARS(p);
  const gain = marketValue - costBasis;
  const gainPct = costBasis > 0 ? (gain / costBasis) * 100 : 0;
  const isEditing = editingPriceId === p.id;

  return `
    <div class="card">
      <div class="card-title" style="display:flex; justify-content:space-between; align-items:center">
        <span>${escapeHtml(p.ticker)} <span class="text-faint" style="font-weight:400">· ${escapeHtml(p.assetName)}</span></span>
        <span class="cat-tag cat-invest">${p.currency}</span>
      </div>
      <div class="summary-grid">
        <div class="summary-stat">
          <div class="label">Cantidad</div>
          <div class="value amount">${p.quantity}</div>
        </div>
        <div class="summary-stat">
          <div class="label">Precio promedio</div>
          <div class="value amount">${formatMoney(p.avgPrice)}</div>
        </div>
        <div class="summary-stat">
          <div class="label">Valor de mercado</div>
          <div class="value amount">${formatMoney(marketValue)}</div>
        </div>
        <div class="summary-stat ${gain >= 0 ? 'cat-save' : 'cat-life'}">
          <div class="label">Ganancia / Pérdida</div>
          <div class="value amount">${gain >= 0 ? '+' : ''}${formatMoney(gain)} (${gainPct.toFixed(1)}%)</div>
        </div>
      </div>

      <div class="field" style="margin-top:14px; margin-bottom:0">
        <label>Precio actual</label>
        ${isEditing ? `
          <div class="field-row" style="align-items:flex-start">
            <input type="number" id="price-input-${p.id}" inputmode="decimal" min="0" step="0.01" value="${p.currentPrice ?? p.avgPrice}" style="flex:1">
            <button class="btn btn-primary" style="width:auto; padding:0 16px" data-save-price="${p.id}" type="button">Guardar</button>
            <button class="btn btn-secondary" style="width:auto; padding:0 16px" data-cancel-price="${p.id}" type="button">Cancelar</button>
          </div>
        ` : `
          <div style="display:flex; align-items:center; justify-content:space-between; min-height:44px">
            <span class="amount">${p.currentPrice !== null ? formatMoney(p.currentPrice) : 'Sin definir'}</span>
            <button class="btn btn-ghost" style="width:auto; padding:0 10px" data-edit-price="${p.id}" type="button">Editar</button>
          </div>
        `}
      </div>

      <button class="btn btn-secondary" data-trade-position="${p.id}" type="button" style="margin-top:10px">Comprar / Vender</button>
    </div>
  `;
}

/* ---------- Trade modal ---------- */
const modal = document.getElementById('trade-modal');
const modalContent = document.getElementById('trade-content');

function closeTradeModal() {
  modal.hidden = true;
}

function openTradeModal(preselectedPositionId = null) {
  const positions = portfolioPositions();
  const isNewOnly = positions.length === 0;

  modalContent.innerHTML = `
    <form id="trade-form">
      <div class="field mt-0" id="field-trade-position">
        <label>Activo</label>
        <select id="trade-position">
          ${positions.map((p) => `<option value="${p.id}" ${p.id === preselectedPositionId ? 'selected' : ''}>${escapeHtml(p.ticker)} · ${escapeHtml(p.assetName)}</option>`).join('')}
          <option value="__new__" ${isNewOnly ? 'selected' : ''}>+ Nueva posición…</option>
        </select>
      </div>

      <div id="new-position-fields" ${isNewOnly ? '' : 'hidden'}>
        <div class="field" id="field-ticker">
          <label for="trade-ticker">Ticker</label>
          <input type="text" id="trade-ticker" placeholder="Ej: AAPL" maxlength="12">
          <div class="field-error" hidden></div>
        </div>
        <div class="field-row">
          <div class="field" id="field-asset-name">
            <label for="trade-asset-name">Nombre</label>
            <input type="text" id="trade-asset-name" placeholder="Ej: Apple Inc." maxlength="60">
            <div class="field-error" hidden></div>
          </div>
          <div class="field" style="max-width:110px">
            <label for="trade-currency">Moneda</label>
            <select id="trade-currency">
              <option value="ARS">ARS</option>
              <option value="USD" selected>USD</option>
            </select>
          </div>
        </div>
      </div>

      <div class="field" id="field-side" ${isNewOnly ? 'hidden' : ''}>
        <label>Operación</label>
        <div class="segmented" id="trade-side">
          <button type="button" data-side="buy" class="is-active">Compra</button>
          <button type="button" data-side="sell">Venta</button>
        </div>
      </div>

      <div class="field-row">
        <div class="field" id="field-quantity">
          <label for="trade-quantity">Cantidad</label>
          <input type="number" id="trade-quantity" inputmode="decimal" min="0" step="0.0001">
          <div class="field-error" hidden></div>
        </div>
        <div class="field" id="field-unit-price">
          <label for="trade-unit-price">Precio unitario</label>
          <input type="number" id="trade-unit-price" inputmode="decimal" min="0" step="0.01">
          <div class="field-error" hidden></div>
        </div>
      </div>

      <div class="field" id="field-trade-date">
        <label for="trade-date">Fecha</label>
        <input type="date" id="trade-date" value="${todayISO()}" max="${todayISO()}">
      </div>

      <div class="field">
        <label for="trade-description">Descripción</label>
        <input type="text" id="trade-description" maxlength="80" placeholder="Opcional">
      </div>

      <div id="trade-error" class="field-error" style="margin:-6px 0 14px; min-height:16px"></div>

      <button type="submit" class="btn btn-primary" id="trade-submit">Guardar operación</button>
    </form>
  `;

  let currentSide = 'buy';

  const positionSelect = document.getElementById('trade-position');
  const newFields = document.getElementById('new-position-fields');
  const sideField = document.getElementById('field-side');

  function syncNewFields() {
    const isNew = positionSelect.value === '__new__';
    newFields.hidden = !isNew;
    sideField.hidden = isNew;
    if (isNew) currentSide = 'buy';
  }
  positionSelect.addEventListener('change', syncNewFields);
  syncNewFields();

  document.querySelectorAll('#trade-side [data-side]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentSide = btn.getAttribute('data-side');
      document.querySelectorAll('#trade-side [data-side]').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  function setError(fieldId, msg) {
    const field = document.getElementById(fieldId);
    const err = field.querySelector('.field-error');
    if (msg) { field.classList.add('has-error'); err.textContent = msg; err.hidden = false; }
    else { field.classList.remove('has-error'); err.hidden = true; }
  }

  document.getElementById('trade-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('trade-error');
    errorEl.textContent = '';
    const isNew = positionSelect.value === '__new__';
    const quantity = parseFloat(document.getElementById('trade-quantity').value);
    const unitPrice = parseFloat(document.getElementById('trade-unit-price').value);
    const date = document.getElementById('trade-date').value;
    const description = document.getElementById('trade-description').value.trim();

    let valid = true;
    setError('field-quantity', null);
    setError('field-unit-price', null);
    if (!quantity || quantity <= 0) { setError('field-quantity', 'Mayor a cero.'); valid = false; }
    if (!unitPrice || unitPrice <= 0) { setError('field-unit-price', 'Mayor a cero.'); valid = false; }

    let ticker = '';
    let assetName = '';
    let currency = 'USD';
    if (isNew) {
      ticker = document.getElementById('trade-ticker').value.trim();
      assetName = document.getElementById('trade-asset-name').value.trim();
      currency = document.getElementById('trade-currency').value;
      setError('field-ticker', null);
      setError('field-asset-name', null);
      if (!ticker) { setError('field-ticker', 'Ingresá un ticker.'); valid = false; }
      if (!assetName) { setError('field-asset-name', 'Ingresá un nombre.'); valid = false; }
    }
    if (!valid) return;

    const submitBtn = document.getElementById('trade-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Guardando…';

    try {
      let positionId = positionSelect.value;
      if (isNew) {
        const position = await getOrCreatePosition({ assetName, ticker, currency });
        positionId = position.id;
      }
      await recordPortfolioTrade({
        positionId,
        side: isNew ? 'buy' : currentSide,
        quantity,
        unitPrice,
        date,
        description
      });
      showToast(currentSide === 'buy' || isNew ? 'Compra registrada.' : 'Venta registrada.');
      closeTradeModal();
      renderPortfolio();
    } catch (err) {
      errorEl.textContent = err.message || 'No se pudo registrar la operación.';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Guardar operación';
    }
  });

  modal.hidden = false;
}

document.getElementById('btn-close-trade').addEventListener('click', closeTradeModal);
