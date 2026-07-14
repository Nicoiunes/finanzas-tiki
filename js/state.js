import { supabase } from './supabase-client.js';
import { showToast } from './ui/toast.js';

const DEFAULT_SETTINGS = { investPercent: 27, exchangeRate: 1000, theme: 'system' };

let data = {
  settings: { ...DEFAULT_SETTINGS },
  incomes: [],
  goals: [],
  movements: [],
  portfolio: []
};
const listeners = new Set();

function notify() {
  listeners.forEach((fn) => fn(data));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getData() {
  return data;
}

export function replaceData(newData) {
  data = newData;
  notify();
}

function uid() {
  return crypto.randomUUID();
}

export function currentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/* ---------- Row <-> app shape mapping ---------- */
function rowToSettings(r) {
  return { investPercent: r.invest_percent, exchangeRate: Number(r.exchange_rate), theme: r.theme };
}
function rowToIncome(r) {
  return { id: r.id, month: r.month, salary: Number(r.salary), bonus: Number(r.bonus), createdAt: new Date(r.created_at).getTime() };
}
function rowToGoal(r) {
  return {
    id: r.id, name: r.name, amount: Number(r.amount), currency: r.currency, deadline: r.deadline,
    status: r.status, createdAt: new Date(r.created_at).getTime(),
    completedAt: r.completed_at ? new Date(r.completed_at).getTime() : null
  };
}
function rowToMovement(r) {
  return {
    id: r.id, date: r.date, amount: Number(r.amount), type: r.type, subcategory: r.subcategory,
    description: r.description || '', goalId: r.goal_id,
    positionId: r.position_id, quantity: r.quantity !== null ? Number(r.quantity) : null,
    side: r.side, unitPrice: r.unit_price !== null ? Number(r.unit_price) : null,
    createdAt: new Date(r.created_at).getTime()
  };
}
function rowToPosition(r) {
  return {
    id: r.id, assetName: r.asset_name, ticker: r.ticker, currency: r.currency,
    quantity: Number(r.quantity), avgPrice: Number(r.avg_price),
    currentPrice: r.current_price !== null ? Number(r.current_price) : null,
    lastPriceUpdatedAt: r.last_price_updated_at ? new Date(r.last_price_updated_at).getTime() : null,
    createdAt: new Date(r.created_at).getTime()
  };
}

/* ---------- Boot: cargar todo desde Supabase tras login ---------- */
export async function initState() {
  const [incomesRes, goalsRes, movementsRes, portfolioRes, settingsRes] = await Promise.all([
    supabase.from('incomes').select('*'),
    supabase.from('goals').select('*'),
    supabase.from('movements').select('*'),
    supabase.from('portfolio_positions').select('*'),
    supabase.from('user_settings').select('*').maybeSingle()
  ]);

  if (incomesRes.error || goalsRes.error || movementsRes.error || portfolioRes.error || settingsRes.error) {
    showToast('No se pudieron cargar tus datos. Revisá tu conexión e intentá de nuevo.', 'error');
  }

  data = {
    settings: settingsRes.data ? rowToSettings(settingsRes.data) : { ...DEFAULT_SETTINGS },
    incomes: (incomesRes.data || []).map(rowToIncome),
    goals: (goalsRes.data || []).map(rowToGoal),
    movements: (movementsRes.data || []).map(rowToMovement),
    portfolio: (portfolioRes.data || []).map(rowToPosition)
  };
  notify();
}

/* ---------- Settings ---------- */
export async function updateSettings(partial) {
  const prev = { ...data.settings };
  data.settings = { ...data.settings, ...partial };
  notify();

  const { error } = await supabase.from('user_settings').upsert({
    invest_percent: data.settings.investPercent,
    exchange_rate: data.settings.exchangeRate,
    theme: data.settings.theme
  });
  if (error) {
    data.settings = prev;
    notify();
    showToast('No se pudo guardar el ajuste.', 'error');
  }
}

/* ---------- Incomes ---------- */
export async function addIncome({ month, salary, bonus }) {
  const existing = data.incomes.find((i) => i.month === month);

  if (existing) {
    const prev = { salary: existing.salary, bonus: existing.bonus };
    existing.salary = salary;
    existing.bonus = bonus;
    notify();
    const { error } = await supabase.from('incomes').update({ salary, bonus }).eq('id', existing.id);
    if (error) {
      Object.assign(existing, prev);
      notify();
      showToast('No se pudo actualizar el ingreso.', 'error');
    }
    return existing;
  }

  const id = uid();
  const income = { id, month, salary, bonus, createdAt: Date.now() };
  data.incomes.push(income);
  notify();
  const { error } = await supabase.from('incomes').insert({ id, month, salary, bonus });
  if (error) {
    data.incomes = data.incomes.filter((i) => i.id !== id);
    notify();
    showToast('No se pudo guardar el ingreso.', 'error');
  }
  return income;
}

export async function deleteIncome(id) {
  const removed = data.incomes.find((i) => i.id === id);
  data.incomes = data.incomes.filter((i) => i.id !== id);
  notify();
  const { error } = await supabase.from('incomes').delete().eq('id', id);
  if (error && removed) {
    data.incomes.push(removed);
    notify();
    showToast('No se pudo borrar el ingreso.', 'error');
  }
}

export function getIncomeForMonth(month) {
  return data.incomes.find((i) => i.month === month) || null;
}

export function sortedIncomes() {
  return [...data.incomes].sort((a, b) => b.month.localeCompare(a.month));
}

/* ---------- Goals ---------- */
export function activeGoal() {
  return data.goals.find((g) => g.status === 'active') || null;
}

export function pastGoals() {
  return [...data.goals]
    .filter((g) => g.status !== 'active')
    .sort((a, b) => (b.completedAt || b.createdAt) - (a.completedAt || a.createdAt));
}

export async function createGoal({ name, amount, currency, deadline }) {
  const prevActive = activeGoal();
  const archivedSnapshot = prevActive ? { status: prevActive.status, completedAt: prevActive.completedAt } : null;
  const newId = uid();
  const goal = { id: newId, name, amount, currency, deadline, status: 'active', createdAt: Date.now(), completedAt: null };

  if (prevActive) {
    prevActive.status = 'archived';
    prevActive.completedAt = Date.now();
  }
  data.goals.push(goal);
  notify();

  try {
    if (prevActive) {
      const { error } = await supabase.from('goals')
        .update({ status: 'archived', completed_at: new Date(prevActive.completedAt).toISOString() })
        .eq('id', prevActive.id);
      if (error) throw error;
    }
    const { error } = await supabase.from('goals').insert({ id: newId, name, amount, currency, deadline, status: 'active' });
    if (error) throw error;
  } catch (err) {
    if (prevActive && archivedSnapshot) Object.assign(prevActive, archivedSnapshot);
    data.goals = data.goals.filter((g) => g.id !== newId);
    notify();
    showToast('No se pudo crear el objetivo.', 'error');
  }
  return goal;
}

export async function updateGoal(id, partial) {
  const goal = data.goals.find((g) => g.id === id);
  if (!goal) return;
  const prev = { ...goal };
  Object.assign(goal, partial);
  notify();

  const { error } = await supabase.from('goals').update({
    name: goal.name, amount: goal.amount, currency: goal.currency, deadline: goal.deadline
  }).eq('id', id);
  if (error) {
    Object.assign(goal, prev);
    notify();
    showToast('No se pudo actualizar el objetivo.', 'error');
  }
}

export async function completeGoal(id) {
  const goal = data.goals.find((g) => g.id === id);
  if (!goal) return;
  const prev = { status: goal.status, completedAt: goal.completedAt };
  goal.status = 'completed';
  goal.completedAt = Date.now();
  notify();

  const { error } = await supabase.from('goals')
    .update({ status: 'completed', completed_at: new Date(goal.completedAt).toISOString() })
    .eq('id', id);
  if (error) {
    Object.assign(goal, prev);
    notify();
    showToast('No se pudo marcar el objetivo como cumplido.', 'error');
  }
}

export async function archiveGoal(id) {
  const goal = data.goals.find((g) => g.id === id);
  if (!goal) return;
  const prev = { status: goal.status, completedAt: goal.completedAt };
  goal.status = 'archived';
  goal.completedAt = Date.now();
  notify();

  const { error } = await supabase.from('goals')
    .update({ status: 'archived', completed_at: new Date(goal.completedAt).toISOString() })
    .eq('id', id);
  if (error) {
    Object.assign(goal, prev);
    notify();
    showToast('No se pudo archivar el objetivo.', 'error');
  }
}

export function goalAmountInARS(goal) {
  if (!goal) return 0;
  return goal.currency === 'USD' ? goal.amount * data.settings.exchangeRate : goal.amount;
}

export function goalSavedAmount(goalId) {
  return data.movements
    .filter((m) => m.type === 'save' && m.goalId === goalId)
    .reduce((sum, m) => sum + m.amount, 0);
}

export function goalProgress(goal) {
  if (!goal) return null;
  const targetARS = goalAmountInARS(goal);
  const saved = goalSavedAmount(goal.id);
  const remaining = Math.max(0, targetARS - saved);
  const today = new Date();
  const deadline = new Date(`${goal.deadline}T00:00:00`);
  const msPerDay = 86400000;
  const daysRemaining = Math.max(0, Math.round((deadline - today) / msPerDay));
  const monthsRemaining = Math.max(1, Math.ceil(daysRemaining / 30.44));
  const monthlyQuota = remaining > 0 ? remaining / monthsRemaining : 0;
  const percent = targetARS > 0 ? Math.min(100, (saved / targetARS) * 100) : 0;
  const isOverdue = deadline < today && remaining > 0;
  return { targetARS, saved, remaining, daysRemaining, monthsRemaining, monthlyQuota, percent, isOverdue };
}

/* ---------- Movements ---------- */
export async function addMovement({ date, amount, type, subcategory, description, goalId }) {
  const id = uid();
  const movement = {
    id, date, amount, type, subcategory,
    description: description || '',
    goalId: type === 'save' ? (goalId || (activeGoal() && activeGoal().id) || null) : null,
    positionId: null, quantity: null, side: null, unitPrice: null,
    createdAt: Date.now()
  };
  data.movements.push(movement);
  notify();

  const { error } = await supabase.from('movements').insert({
    id, date, amount, type, subcategory, description: movement.description, goal_id: movement.goalId
  });
  if (error) {
    data.movements = data.movements.filter((m) => m.id !== id);
    notify();
    showToast('No se pudo guardar el movimiento.', 'error');
  }
  return movement;
}

export async function updateMovement(id, partial) {
  const mv = data.movements.find((m) => m.id === id);
  if (!mv) return;
  const prev = { ...mv };
  Object.assign(mv, partial);
  notify();

  const { error } = await supabase.from('movements').update({
    date: mv.date, amount: mv.amount, type: mv.type, subcategory: mv.subcategory,
    description: mv.description, goal_id: mv.goalId
  }).eq('id', id);
  if (error) {
    Object.assign(mv, prev);
    notify();
    showToast('No se pudo actualizar el movimiento.', 'error');
  }
}

export async function deleteMovement(id) {
  const removed = data.movements.find((m) => m.id === id);
  data.movements = data.movements.filter((m) => m.id !== id);
  notify();
  const { error } = await supabase.from('movements').delete().eq('id', id);
  if (error && removed) {
    data.movements.push(removed);
    notify();
    showToast('No se pudo borrar el movimiento.', 'error');
  }
}

export function movementsForMonth(month) {
  return data.movements.filter((m) => m.date.slice(0, 7) === month);
}

/* ---------- Monthly real summary ---------- */
export function monthSummary(month) {
  const mvs = movementsForMonth(month);
  const income = getIncomeForMonth(month);
  const totals = { life: 0, invest: 0, save: 0 };
  mvs.forEach((m) => {
    // una venta de portafolio es un ingreso de caja, no "invertido este mes"
    if (m.side === 'sell') return;
    totals[m.type] += m.amount;
  });
  const incomeTotal = income ? income.salary + income.bonus : 0;
  return {
    income: incomeTotal,
    life: totals.life,
    invest: totals.invest,
    save: totals.save,
    hasIncome: !!income,
    hasMovements: mvs.length > 0
  };
}

/* ---------- Planned repartition ---------- */
export function plannedRepartition(month) {
  const income = getIncomeForMonth(month);
  const incomeTotal = income ? income.salary + income.bonus : 0;
  const investPercent = data.settings.investPercent;
  const investAmount = incomeTotal * (investPercent / 100);
  const goal = activeGoal();
  const progress = goal ? goalProgress(goal) : null;
  const neededQuota = progress ? progress.monthlyQuota : 0;
  const remainderAfterInvest = Math.max(0, incomeTotal - investAmount);
  const saveAmount = Math.min(neededQuota, remainderAfterInvest);
  const lifeAmount = Math.max(0, remainderAfterInvest - saveAmount);
  const shortfall = neededQuota > remainderAfterInvest ? neededQuota - remainderAfterInvest : 0;
  return {
    incomeTotal,
    investPercent,
    investAmount,
    saveAmount,
    lifeAmount,
    neededQuota,
    shortfall,
    hasIncome: !!income,
    hasGoal: !!goal
  };
}

/* ---------- Chart data ---------- */
export function lifeExpenseBreakdown(month) {
  const mvs = movementsForMonth(month).filter((m) => m.type === 'life');
  const bySub = {};
  mvs.forEach((m) => { bySub[m.subcategory] = (bySub[m.subcategory] || 0) + m.amount; });
  const total = Object.values(bySub).reduce((s, v) => s + v, 0);
  return Object.entries(bySub)
    .map(([subcategory, amount]) => ({ subcategory, amount, pct: total > 0 ? (amount / total) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export function goalTimeline(goal) {
  if (!goal) return null;
  const start = new Date(goal.createdAt);
  const deadline = new Date(`${goal.deadline}T00:00:00`);
  const months = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const endCursor = new Date(deadline.getFullYear(), deadline.getMonth(), 1);
  while (cursor <= endCursor) {
    months.push(currentMonthKey(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  const targetARS = goalAmountInARS(goal);
  const totalMonths = Math.max(1, months.length - 1);
  let cumulative = 0;
  const savedByMonth = {};
  data.movements
    .filter((m) => m.type === 'save' && m.goalId === goal.id)
    .forEach((m) => {
      const mk = m.date.slice(0, 7);
      savedByMonth[mk] = (savedByMonth[mk] || 0) + m.amount;
    });
  const nowKey = currentMonthKey();
  const actual = [];
  const pace = [];
  months.forEach((mk, idx) => {
    cumulative += savedByMonth[mk] || 0;
    actual.push(mk <= nowKey ? cumulative : null);
    pace.push((targetARS / totalMonths) * idx);
  });
  return { months, actual, pace, targetARS };
}

/* ---------- Portfolio ---------- */
export function portfolioPositions() {
  return [...data.portfolio].sort((a, b) => a.ticker.localeCompare(b.ticker));
}

export function positionMarketValueARS(position) {
  const price = position.currentPrice ?? position.avgPrice;
  const value = position.quantity * price;
  return position.currency === 'USD' ? value * data.settings.exchangeRate : value;
}

export function positionCostBasisARS(position) {
  const cost = position.quantity * position.avgPrice;
  return position.currency === 'USD' ? cost * data.settings.exchangeRate : cost;
}

export function portfolioSummary() {
  const positions = data.portfolio.filter((p) => p.quantity > 0);
  const marketValue = positions.reduce((sum, p) => sum + positionMarketValueARS(p), 0);
  const costBasis = positions.reduce((sum, p) => sum + positionCostBasisARS(p), 0);
  const gain = marketValue - costBasis;
  const gainPct = costBasis > 0 ? (gain / costBasis) * 100 : 0;
  return { positions, marketValue, costBasis, gain, gainPct };
}

export async function getOrCreatePosition({ assetName, ticker, currency }) {
  const normalizedTicker = ticker.trim().toUpperCase();
  const existing = data.portfolio.find((p) => p.ticker === normalizedTicker);
  if (existing) return existing;

  const { data: row, error } = await supabase
    .from('portfolio_positions')
    .upsert(
      { asset_name: assetName, ticker: normalizedTicker, currency, quantity: 0, avg_price: 0 },
      { onConflict: 'user_id,ticker' }
    )
    .select()
    .single();
  if (error) throw error;

  const position = rowToPosition(row);
  data.portfolio.push(position);
  notify();
  return position;
}

export async function updatePositionPrice(id, currentPrice) {
  const position = data.portfolio.find((p) => p.id === id);
  if (!position) return;
  const prevPrice = position.currentPrice;
  const prevUpdatedAt = position.lastPriceUpdatedAt;
  position.currentPrice = currentPrice;
  position.lastPriceUpdatedAt = Date.now();
  notify();

  const { error } = await supabase.from('portfolio_positions')
    .update({ current_price: currentPrice, last_price_updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) {
    position.currentPrice = prevPrice;
    position.lastPriceUpdatedAt = prevUpdatedAt;
    notify();
    showToast('No se pudo actualizar el precio.', 'error');
  }
}

export async function recordPortfolioTrade({ positionId, side, quantity, unitPrice, date, description }) {
  const { error } = await supabase.rpc('record_portfolio_trade', {
    p_position_id: positionId,
    p_side: side,
    p_quantity: quantity,
    p_unit_price: unitPrice,
    p_date: date,
    p_description: description || ''
  });
  if (error) throw error;

  const [movementsRes, portfolioRes] = await Promise.all([
    supabase.from('movements').select('*'),
    supabase.from('portfolio_positions').select('*')
  ]);
  data.movements = (movementsRes.data || []).map(rowToMovement);
  data.portfolio = (portfolioRes.data || []).map(rowToPosition);
  notify();
}
