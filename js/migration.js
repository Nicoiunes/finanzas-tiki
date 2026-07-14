import { supabase } from './supabase-client.js';
import { getData, initState } from './state.js';

const MIGRATED_FLAG = 'finanzas-tiki-migrated-v1';

export function hasMigrated() {
  try { return localStorage.getItem(MIGRATED_FLAG) === '1'; } catch (err) { return false; }
}

export function accountIsEmpty() {
  const { incomes, goals, movements } = getData();
  return incomes.length === 0 && goals.length === 0 && movements.length === 0;
}

export async function importLegacyData(legacy) {
  const goalIdMap = new Map();
  const goals = legacy.goals.map((g) => {
    const id = crypto.randomUUID();
    goalIdMap.set(g.id, id);
    return {
      id, name: g.name, amount: g.amount, currency: g.currency, deadline: g.deadline,
      status: g.status, createdAt: g.createdAt, completedAt: g.completedAt ?? null
    };
  });
  const incomes = legacy.incomes.map((i) => ({
    id: crypto.randomUUID(), month: i.month, salary: i.salary, bonus: i.bonus, createdAt: i.createdAt
  }));
  const movements = legacy.movements.map((m) => ({
    id: crypto.randomUUID(), date: m.date, amount: m.amount, type: m.type, subcategory: m.subcategory,
    description: m.description || '', goalId: m.goalId ? (goalIdMap.get(m.goalId) || null) : null,
    createdAt: m.createdAt
  }));

  const { error } = await supabase.rpc('import_legacy_data', {
    p_goals: goals,
    p_incomes: incomes,
    p_movements: movements
  });
  if (error) throw error;

  if (legacy.settings && Object.keys(legacy.settings).length > 0) {
    try {
      await supabase.from('user_settings').upsert({
        invest_percent: legacy.settings.investPercent ?? 27,
        exchange_rate: legacy.settings.exchangeRate ?? 1000,
        theme: legacy.settings.theme ?? 'system'
      });
    } catch (err) {
      /* no crítico: si falla, quedan los ajustes por defecto */
    }
  }

  try { localStorage.setItem(MIGRATED_FLAG, '1'); } catch (err) { /* no crítico */ }
  await initState();
}
