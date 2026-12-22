import type {
  Client,
  GrowthData,
  Opportunity,
  Product,
  Sale,
} from '../types';

export function safeNum(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export interface PriceMarginResult {
  grossProfit: number;
  marginPct: number;
  markupPct: number;
  maxDiscountPct: number;
  minSafePrice: number;
  valid: boolean;
}

export function calcPriceMargin(
  price: number,
  cost: number,
  targetMinMarginPct: number
): PriceMarginResult {
  const p = Math.max(0, safeNum(price));
  const c = Math.max(0, safeNum(cost));
  const minM = clamp(safeNum(targetMinMarginPct), 0, 99);

  if (p <= 0) {
    const minSafePrice = c > 0 ? c / (1 - minM / 100) : 0;
    return {
      grossProfit: -c,
      marginPct: 0,
      markupPct: 0,
      maxDiscountPct: 0,
      minSafePrice: safeNum(minSafePrice),
      valid: false,
    };
  }

  const grossProfit = p - c;
  const marginPct = (grossProfit / p) * 100;
  const markupPct = c > 0 ? (grossProfit / c) * 100 : 0;
  const minSafePrice = c > 0 ? c / (1 - minM / 100) : 0;
  const maxDiscountPct =
    p > minSafePrice && p > 0 ? ((p - minSafePrice) / p) * 100 : 0;

  return {
    grossProfit: safeNum(grossProfit),
    marginPct: clamp(marginPct, -1000, 100),
    markupPct: clamp(markupPct, -1000, 10000),
    maxDiscountPct: clamp(maxDiscountPct, 0, 100),
    minSafePrice: safeNum(minSafePrice),
    valid: true,
  };
}

export interface BreakEvenResult {
  contributionMargin: number;
  unitsNeeded: number;
  revenueNeeded: number;
  feasible: boolean;
}

export function calcBreakEven(
  fixedCosts: number,
  pricePerUnit: number,
  variableCostPerUnit: number
): BreakEvenResult {
  const fixed = Math.max(0, safeNum(fixedCosts));
  const price = Math.max(0, safeNum(pricePerUnit));
  const varCost = Math.max(0, safeNum(variableCostPerUnit));
  const contributionMargin = price - varCost;

  if (contributionMargin <= 0 || fixed === 0) {
    return {
      contributionMargin: safeNum(contributionMargin),
      unitsNeeded: 0,
      revenueNeeded: 0,
      feasible: fixed === 0 && contributionMargin >= 0,
    };
  }

  const unitsNeeded = Math.ceil(fixed / contributionMargin);
  return {
    contributionMargin: safeNum(contributionMargin),
    unitsNeeded: safeNum(unitsNeeded),
    revenueNeeded: safeNum(unitsNeeded * price),
    feasible: true,
  };
}

export interface FunnelMetrics {
  leads: number;
  qualified: number;
  proposals: number;
  salesCount: number;
  estimatedRevenue: number;
  overallConversionPct: number;
}

export function calcFunnel(
  visitors: number,
  leadRatePct: number,
  qualifiedRatePct: number,
  proposalRatePct: number,
  closeRatePct: number,
  ticketAvg: number
): FunnelMetrics {
  const v = Math.max(0, safeNum(visitors));
  const lr = clamp(leadRatePct, 0, 100) / 100;
  const qr = clamp(qualifiedRatePct, 0, 100) / 100;
  const pr = clamp(proposalRatePct, 0, 100) / 100;
  const cr = clamp(closeRatePct, 0, 100) / 100;
  const ticket = Math.max(0, safeNum(ticketAvg));

  const leads = Math.round(v * lr);
  const qualified = Math.round(leads * qr);
  const proposals = Math.round(qualified * pr);
  const salesCount = Math.round(proposals * cr);
  const overallConversionPct = v > 0 ? (salesCount / v) * 100 : 0;

  return {
    leads,
    qualified,
    proposals,
    salesCount,
    estimatedRevenue: safeNum(salesCount * ticket),
    overallConversionPct: clamp(overallConversionPct, 0, 100),
  };
}

export interface CacLtvResult {
  cac: number;
  ltv: number;
  ratio: number | null;
  paybackMonths: number | null;
  hasData: boolean;
  hasCac: boolean;
}

export function calcCacLtv(
  marketingSpend: number,
  newCustomers: number,
  avgMonthlyRevenuePerCustomer: number,
  grossMarginPct: number,
  retentionMonths: number
): CacLtvResult {
  const spend = Math.max(0, safeNum(marketingSpend));
  const customers = Math.max(0, safeNum(newCustomers));
  const arpu = Math.max(0, safeNum(avgMonthlyRevenuePerCustomer));
  const margin = clamp(grossMarginPct, 0, 100) / 100;
  const months = Math.max(0, safeNum(retentionMonths));

  if (customers <= 0) {
    return { cac: 0, ltv: 0, ratio: null, paybackMonths: null, hasData: false, hasCac: false };
  }

  const cac = spend / customers;
  const monthlyMargin = arpu * margin;
  const ltv = monthlyMargin * months;
  const hasCac = cac > 0;
  const ratio = hasCac ? clamp(ltv / cac, 0, 999) : null;
  const paybackMonths = !hasCac ? 0 : monthlyMargin > 0 ? clamp(cac / monthlyMargin, 0, 999) : null;

  return {
    cac: safeNum(cac),
    ltv: safeNum(ltv),
    ratio: ratio === null ? null : safeNum(ratio),
    paybackMonths: paybackMonths === null ? null : safeNum(paybackMonths),
    hasData: true,
    hasCac,
  };
}

export interface RevenueSnapshot {
  paidRevenue: number;
  pendingRevenue: number;
  paidCount: number;
  avgTicket: number;
  avgMarginPct: number;
  weightedPipeline: number;
  rawPipeline: number;
  openOpportunities: number;
  wonCount: number;
  lostCount: number;
  winRatePct: number;
  potentialRecurring: number;
  conservativeForecast: number;
  baseForecast: number;
  optimisticForecast: number;
}

export function computeRevenueSnapshot(
  sales: Sale[],
  opportunities: Opportunity[],
  products: Product[],
  forecast?: GrowthData['forecast']
): RevenueSnapshot {
  const paidSales = sales.filter((s) => s.status === 'pagada');
  const paidRevenue = paidSales.reduce((acc, s) => acc + Math.max(0, safeNum(s.amount)), 0);
  const pendingRevenue = sales
    .filter((s) => s.status === 'pendiente')
    .reduce((acc, s) => acc + Math.max(0, safeNum(s.amount)), 0);
  const paidCount = paidSales.length;
  const avgTicket = paidCount > 0 ? paidRevenue / paidCount : 0;

  const activeProducts = products.filter((p) => p.price > 0);
  const avgMarginPct =
    activeProducts.length > 0
      ? activeProducts.reduce((acc, p) => acc + ((p.price - Math.max(0, p.cost)) / p.price) * 100, 0) /
        activeProducts.length
      : 0;

  const openOpps = opportunities.filter((o) => o.stage !== 'ganada' && o.stage !== 'perdida');
  const rawPipeline = openOpps.reduce((acc, o) => acc + Math.max(0, safeNum(o.value)), 0);
  const weightedPipeline = openOpps.reduce(
    (acc, o) => acc + Math.max(0, safeNum(o.value)) * (clamp(o.probability, 0, 100) / 100),
    0
  );

  const wonCount = opportunities.filter((o) => o.stage === 'ganada').length;
  const lostCount = opportunities.filter((o) => o.stage === 'perdida').length;
  const decided = wonCount + lostCount;
  const winRatePct = decided > 0 ? (wonCount / decided) * 100 : 0;

  const recurringProducts = products.filter((p) =>
    /mensual|suscrip|retainer|recurrent|club|monthly|subscrip|abonnement/i.test(
      `${p.category} ${p.stockOrType} ${p.name}`
    )
  );
  const potentialRecurring = recurringProducts.reduce(
    (acc, p) => acc + Math.max(0, safeNum(p.price)),
    0
  );

  const fCons = clamp(forecast?.conservativeFactor ?? 0.7, 0, 5);
  const fBase = clamp(forecast?.baseFactor ?? 1.0, 0, 5);
  const fOpt = clamp(forecast?.optimisticFactor ?? 1.35, 0, 5);
  const basePool = paidRevenue * 0.65 + weightedPipeline;

  return {
    paidRevenue: safeNum(paidRevenue),
    pendingRevenue: safeNum(pendingRevenue),
    paidCount,
    avgTicket: safeNum(avgTicket),
    avgMarginPct: clamp(avgMarginPct, 0, 100),
    weightedPipeline: safeNum(weightedPipeline),
    rawPipeline: safeNum(rawPipeline),
    openOpportunities: openOpps.length,
    wonCount,
    lostCount,
    winRatePct: clamp(winRatePct, 0, 100),
    potentialRecurring: safeNum(potentialRecurring),
    conservativeForecast: safeNum(Math.round(basePool * fCons)),
    baseForecast: safeNum(Math.round(basePool * fBase)),
    optimisticForecast: safeNum(Math.round(basePool * fOpt)),
  };
}

export function scoreOpportunity(opp: Opportunity): number {
  const valScore = Math.min(40, (Math.max(0, safeNum(opp.value)) / 3000) * 40);
  const probScore = (clamp(opp.probability, 0, 100) / 100) * 45;
  const stageBonus =
    opp.stage === 'negociacion'
      ? 15
      : opp.stage === 'propuesta'
        ? 10
        : opp.stage === 'contactado'
          ? 5
          : 0;
  return Math.round(clamp(valScore + probScore + stageBonus, 0, 100));
}

export function scoreClient(client: Client, opps: Opportunity[]): number {
  const spendScore = Math.min(45, (Math.max(0, safeNum(client.totalSpent)) / 4000) * 45);
  const statusBonus =
    client.status === 'vip'
      ? 35
      : client.status === 'activo'
        ? 25
        : client.status === 'prospecto'
          ? 15
          : 10;
  const activeOpps = opps.filter(
    (o) => o.clientId === client.id && o.stage !== 'ganada' && o.stage !== 'perdida'
  ).length;
  const oppBonus = Math.min(20, activeOpps * 10);
  return Math.round(clamp(spendScore + statusBonus + oppBonus, 0, 100));
}

export function calcActionPriority(impact: number, effort: number, urgency: number): number {
  const imp = clamp(impact, 1, 5);
  const eff = clamp(effort, 1, 5);
  const urg = clamp(urgency, 1, 5);
  return Math.round(((imp * 2 + urg * 1.5) / (eff * 0.6 + 1)) * 10) / 10;
}

export function calcIceScore(impact: number, confidence: number, ease: number): number {
  const i = clamp(impact, 1, 10);
  const c = clamp(confidence, 1, 10);
  const e = clamp(ease, 1, 10);
  return Math.round(((i + c + e) / 3) * 10) / 10;
}

export function calcSaasSimulator(cfg: GrowthData['saasSim']) {
  const free = Math.max(0, Math.round(safeNum(cfg.freeUsers)));
  const proPrice = Math.max(0, safeNum(cfg.proPrice));
  const proConv = clamp(cfg.proConversionPct, 0, 100) / 100;
  const agencyPrice = Math.max(0, safeNum(cfg.agencyPrice));
  const agencyConv = clamp(cfg.agencyConversionPct, 0, 100) / 100;

  const proUsers = Math.round(free * proConv);
  const agencyUsers = Math.round(free * agencyConv);
  const mrr = proUsers * proPrice + agencyUsers * agencyPrice;
  return {
    proUsers,
    agencyUsers,
    mrr: safeNum(mrr),
    arr: safeNum(mrr * 12),
  };
}
