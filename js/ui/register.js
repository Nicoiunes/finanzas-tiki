import { suggestMovement, AiError } from '../ai.js';
import { openConfirmModal } from './confirm-card.js';
import { showToast } from './toast.js';
import { getData } from '../state.js';

const container = document.getElementById('register-content');

export function renderRegister() {
  const hasApiKey = !!getData().settings.apiKey;

  container.innerHTML = `
    <div class="section-title mt-0">Registro rápido</div>
    <div class="card">
      <p class="text-muted" style="font-size:13.5px; margin-bottom:14px">
        Contá qué hiciste con la plata, en tus palabras. Ej: "me compré una coca por 1500" o "aparté 150.000 para el viaje".
      </p>
      <div class="field mt-0">
        <textarea id="nl-input" placeholder="Escribí acá..." maxlength="200"></textarea>
      </div>
      <button class="btn btn-primary" id="btn-suggest" type="button">Sugerir con IA</button>
      ${!hasApiKey ? `<div class="field-hint" style="margin-top:10px">No tenés una API key configurada — podés registrar el movimiento manualmente igual.</div>` : ''}
      <div class="divider-label">o</div>
      <button class="btn btn-secondary" id="btn-manual" type="button">Cargar manualmente</button>
      <div id="suggestion-slot"></div>
    </div>
  `;

  const slot = document.getElementById('suggestion-slot');
  const textarea = document.getElementById('nl-input');

  document.getElementById('btn-manual').addEventListener('click', () => {
    openConfirmModal({ onSaved: () => { textarea.value = ''; slot.innerHTML = ''; } });
  });

  document.getElementById('btn-suggest').addEventListener('click', async () => {
    const text = textarea.value.trim();
    if (!text) { showToast('Escribí algo primero.', 'error'); return; }

    slot.innerHTML = `
      <div class="suggestion-card is-loading">
        <div class="spinner"></div>
        <span>Analizando con Claude...</span>
      </div>
    `;

    try {
      const suggestion = await suggestMovement(text);
      slot.innerHTML = '';
      openConfirmModal({
        initial: suggestion,
        onSaved: () => { textarea.value = ''; slot.innerHTML = ''; }
      });
    } catch (err) {
      slot.innerHTML = '';
      const message = err instanceof AiError ? err.message : 'No se pudo sugerir automáticamente. Completá los datos manualmente.';
      showToast(message, 'error');
      openConfirmModal({
        initial: { description: text },
        onSaved: () => { textarea.value = ''; slot.innerHTML = ''; }
      });
    }
  });
}
