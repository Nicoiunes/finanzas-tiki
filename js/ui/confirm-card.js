import { addMovement, updateMovement, deleteMovement } from '../state.js';
import { mountMovementForm } from './movement-form.js';
import { showToast } from './toast.js';

const modal = document.getElementById('confirm-modal');
const content = document.getElementById('confirm-content');
const titleEl = document.getElementById('confirm-title');

function closeModal() {
  modal.hidden = true;
}

export function openConfirmModal({ initial = {}, editingId = null, onSaved = null } = {}) {
  titleEl.textContent = editingId ? 'Editar movimiento' : 'Nuevo movimiento';

  const extraActions = editingId
    ? '<button type="button" class="btn btn-danger" id="btn-confirm-delete" style="margin-top:8px">Borrar movimiento</button>'
    : '';

  mountMovementForm(content, {
    initial,
    idPrefix: 'edit',
    submitLabel: editingId ? 'Guardar cambios' : null,
    extraActions,
    onSubmit(payload) {
      if (editingId) {
        updateMovement(editingId, payload);
        showToast('Movimiento actualizado.');
      } else {
        addMovement(payload);
        showToast('Movimiento guardado.');
      }
      closeModal();
      if (onSaved) onSaved();
    }
  });

  if (editingId) {
    document.getElementById('btn-confirm-delete').addEventListener('click', () => {
      if (!confirm('¿Borrar este movimiento? No se puede deshacer.')) return;
      deleteMovement(editingId);
      showToast('Movimiento borrado.');
      closeModal();
      if (onSaved) onSaved();
    });
  }

  modal.hidden = false;
}

document.getElementById('btn-close-confirm').addEventListener('click', closeModal);
