import { showToast } from './ui/toast.js';

const LEGACY_STORAGE_KEY = 'finanzas-tiki-data-v1';

export function loadLegacyData() {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.movements)) return null;
    return {
      settings: parsed.settings || {},
      incomes: Array.isArray(parsed.incomes) ? parsed.incomes : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      movements: Array.isArray(parsed.movements) ? parsed.movements : []
    };
  } catch (err) {
    return null;
  }
}

export function exportData(data) {
  try {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const date = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `finanzas-tiki-backup-${date}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch (err) {
    showToast('No se pudo exportar el backup.', 'error');
    return false;
  }
}
