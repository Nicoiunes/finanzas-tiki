import { showToast } from './ui/toast.js';

const STORAGE_KEY = 'finanzas-tiki-data-v1';
const DATA_VERSION = 1;

function defaultData() {
  return {
    version: DATA_VERSION,
    settings: {
      investPercent: 27,
      exchangeRate: 1000,
      theme: 'system',
      apiKey: ''
    },
    incomes: [],
    goals: [],
    movements: []
  };
}

export function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaultData();
    return {
      ...defaultData(),
      ...parsed,
      settings: { ...defaultData().settings, ...(parsed.settings || {}) },
      incomes: Array.isArray(parsed.incomes) ? parsed.incomes : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      movements: Array.isArray(parsed.movements) ? parsed.movements : []
    };
  } catch (err) {
    showToast('No se pudieron cargar tus datos guardados.', 'error');
    return defaultData();
  }
}

export function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    showToast('No se pudo guardar. Verificá el espacio disponible en el dispositivo.', 'error');
    return false;
  }
}

export function exportData(data) {
  try {
    const { apiKey, ...settingsWithoutKey } = data.settings;
    const exportable = { ...data, settings: settingsWithoutKey };
    const blob = new Blob([JSON.stringify(exportable, null, 2)], { type: 'application/json' });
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

export function parseImportFile(text) {
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.movements)) {
      showToast('El archivo no tiene el formato esperado.', 'error');
      return null;
    }
    return {
      ...defaultData(),
      ...parsed,
      settings: { ...defaultData().settings, ...(parsed.settings || {}) },
      incomes: Array.isArray(parsed.incomes) ? parsed.incomes : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      movements: Array.isArray(parsed.movements) ? parsed.movements : []
    };
  } catch (err) {
    showToast('No se pudo leer el archivo. ¿Es un backup válido de Finanzas Tiki?', 'error');
    return null;
  }
}
