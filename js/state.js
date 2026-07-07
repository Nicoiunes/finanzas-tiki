import { loadData, saveData } from './storage.js';

let data = loadData();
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
  saveData(data);
  notify();
}

function commit() {
  saveData(data);
  notify();
}

function uid() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function currentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/* ---------- Settings ---------- */
export function updateSettings(partial) {
  data.settings = { ...data.settings, ...partial };
  commit();
}

/* ---------- Incomes ---------- */
export function addIncome({ month, salary, bonus }) {
  const existing = data.incomes.find((i) => i.month === month);
  if (existing) {
    existing.salary = salary;
    existing.bonus = bonus;
  } else {
    data.incomes.push({ id: uid(), month, salary, bonus, createdAt: Date.now() });
  }
  commit();
}

export function deleteIncome(id) {
  data.incomes = data.incomes.filter((i) => i.id !== id);
  commit();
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

export function createGoal({ name, amount, currency, deadline }) {
  const existingActive = activeGoal();
  if (existingActive) {
    existingActive.status = 'archived';
    existingActive.completedAt = Date.now();
  }
  const goal = {
    id: uid(),
    name,
    amount,
    currency,
    deadline,
    status: 'active',
    createdAt: Date.now(),
    completedAt: null
  };
  data.goals.push(goal);
  commit();
  return goal;
}

export function updateGoal(id, partial) {
  const goal = data.goals.find((g) => g.id === id);
  if (!goal) return;
  Object.assign(goal, partial);
  commit();
}

export function completeGoal(id) {
  const goal = data.goals.find((g) => g.id === id);
  if (!goal) return;
  goal.status = 'completed';
  goal.completedAt = Date.now();
  commit();
}

export function archiveGoal(id) {
  const goal = data.goals.find((g) => g.id === id);
  if (!goal) return;
  goal.status = 'archived';
  goal.completedAt = Date.now();
  commit();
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
export function addMovement({ date, amount, type, subcategory, description, goalId }) {
  data.movements.push({
    id: uid(),
    date,
    amount,
    type,
    subcategory,
    description: description || '',
    goalId: type === 'save' ? (goalId || (activeGoal() && activeGoal().id) || null) : null,
    createdAt: Date.now()
  });
  commit();
}

export function updateMovement(id, partial) {
  const mv = data.movements.find((m) => m.id === id);
  if (!mv) return;
  Object.assign(mv, partial);
  commit();
}

export function deleteMovement(id) {
  data.movements = data.movements.filter((m) => m.id !== id);
  commit();
}

export function movementsForMonth(month) {
  return data.movements.filter((m) => m.date.slice(0, 7) === month);
}

/* ---------- Monthly real summary ---------- */
export function monthSummary(month) {
  const mvs = movementsForMonth(month);
  const income = getIncomeForMonth(month);
  const totals = { life: 0, invest: 0, save: 0 };
  mvs.forEach((m) => { totals[m.type] += m.amount; });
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
