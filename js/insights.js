import {
  getData, currentMonthKey, monthSummary, plannedRepartition,
  activeGoal, goalProgress, movementsForMonth, getIncomeForMonth, sortedIncomes
} from './state.js';

function monthsBack(n, fromMonth) {
  const [y, m] = fromMonth.split('-').map(Number);
  const result = [];
  for (let i = n; i >= 1; i--) {
    const d = new Date(y, m - 1 - i, 1);
    result.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return result;
}

function subcategorySpend(month, subcategory) {
  return movementsForMonth(month)
    .filter((m) => m.type === 'life' && m.subcategory === subcategory)
    .reduce((sum, m) => sum + m.amount, 0);
}

function insightSubcategoryVsAverage() {
  const month = currentMonthKey();
  const current = movementsForMonth(month).filter((m) => m.type === 'life');
  if (current.length === 0) return null;

  const bySub = {};
  current.forEach((m) => { bySub[m.subcategory] = (bySub[m.subcategory] || 0) + m.amount; });
  const top = Object.entries(bySub).sort((a, b) => b[1] - a[1])[0];
  if (!top) return null;
  const [subcategory, currentAmount] = top;

  const priorMonths = monthsBack(3, month);
  const priorAmounts = priorMonths.map((m) => subcategorySpend(m, subcategory));
  const monthsWithData = priorAmounts.filter((a) => a > 0).length;
  if (monthsWithData < 2) return null;

  const avg = priorAmounts.reduce((s, a) => s + a, 0) / priorMonths.length;
  if (avg === 0) return null;
  const diffPct = ((currentAmount - avg) / avg) * 100;
  if (Math.abs(diffPct) < 5) return null;

  const direction = diffPct > 0 ? 'más' : 'menos';
  return `Este mes gastaste ${Math.abs(diffPct).toFixed(0)}% ${direction} en ${subcategory} que tu promedio reciente.`;
}

function insightGoalProjection() {
  const goal = activeGoal();
  if (!goal) return null;
  const progress = goalProgress(goal);
  if (!progress || progress.remaining <= 0) return null;

  const contributions = {};
  getData().movements
    .filter((m) => m.type === 'save' && m.goalId === goal.id)
    .forEach((m) => {
      const mk = m.date.slice(0, 7);
      contributions[mk] = (contributions[mk] || 0) + m.amount;
    });
  const monthsWithContribution = Object.keys(contributions);
  if (monthsWithContribution.length < 2) return null;

  const avgMonthly = Object.values(contributions).reduce((s, v) => s + v, 0) / monthsWithContribution.length;
  if (avgMonthly <= 0) return null;

  const monthsToFinish = Math.ceil(progress.remaining / avgMonthly);
  const diffMonths = monthsToFinish - progress.monthsRemaining;
  if (diffMonths === 0) return `A tu ritmo de ahorro actual, vas a llegar justo a tiempo a tu objetivo "${goal.name}".`;

  const weeks = Math.round(Math.abs(diffMonths) * 4.33);
  if (diffMonths < 0) {
    return `A este ritmo, vas a cumplir "${goal.name}" unas ${weeks} semana${weeks === 1 ? '' : 's'} antes de la fecha límite.`;
  }
  return `A este ritmo, vas a llegar a "${goal.name}" unas ${weeks} semana${weeks === 1 ? '' : 's'} después de la fecha límite.`;
}

function insightInvestStreak() {
  const month = currentMonthKey();
  const pastMonths = monthsBack(6, month);
  const results = pastMonths.map((m) => {
    const summary = monthSummary(m);
    if (!summary.hasIncome) return null;
    const plan = plannedRepartition(m);
    return summary.invest >= plan.investAmount * 0.95;
  }).filter((r) => r !== null);

  if (results.length < 3) return null;

  const last = results[results.length - 1];
  let streak = 1;
  for (let i = results.length - 2; i >= 0; i--) {
    if (results[i] === last) streak++;
    else break;
  }
  if (streak < 3) return null;

  return last
    ? `Llevás ${streak} meses seguidos cumpliendo tu meta de inversión.`
    : `Llevás ${streak} meses seguidos sin llegar a tu meta de inversión planificada.`;
}

function insightIncomeVsAverage() {
  const month = currentMonthKey();
  const income = getIncomeForMonth(month);
  if (!income) return null;

  const priorIncomes = sortedIncomes().filter((i) => i.month !== month);
  if (priorIncomes.length < 2) return null;

  const avg = priorIncomes.reduce((s, i) => s + i.salary + i.bonus, 0) / priorIncomes.length;
  if (avg === 0) return null;
  const current = income.salary + income.bonus;
  const diffPct = ((current - avg) / avg) * 100;
  if (Math.abs(diffPct) < 5) return null;

  const direction = diffPct > 0 ? 'por encima' : 'por debajo';
  return `Tu ingreso de este mes está ${Math.abs(diffPct).toFixed(0)}% ${direction} de tu promedio histórico.`;
}

export function getInsights() {
  return [
    insightIncomeVsAverage(),
    insightGoalProjection(),
    insightSubcategoryVsAverage(),
    insightInvestStreak()
  ].filter(Boolean).slice(0, 3);
}
