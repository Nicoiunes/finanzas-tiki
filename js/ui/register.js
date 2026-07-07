import { openConfirmModal } from './confirm-card.js';

const container = document.getElementById('register-content');

export function renderRegister() {
  container.innerHTML = `
    <div class="section-title mt-0">Registrar movimiento</div>
    <div class="card">
      <p class="text-muted" style="font-size:13.5px; margin-bottom:16px">
        Cargá un gasto de vida, una inversión o un aporte a tu objetivo. Vas a poder elegir la categoría, la subcategoría y el monto antes de guardarlo.
      </p>
      <button class="btn btn-primary" id="btn-manual" type="button">Cargar movimiento</button>
    </div>
  `;

  document.getElementById('btn-manual').addEventListener('click', () => {
    openConfirmModal({});
  });
}
