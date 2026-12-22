import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  FlaskConical,
  MessageSquare,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { createDefaultGrowthData } from '../data/demoData';
import { useI18n } from '../i18n/I18nContext';
import type {
  AffiliateRecord,
  AgentId,
  GrowthData,
  GrowthExperiment,
  PersonalGoal,
  WorkspaceState,
} from '../types';
import {
  calcActionPriority,
  calcBreakEven,
  calcCacLtv,
  calcFunnel,
  calcIceScore,
  calcPriceMargin,
  calcSaasSimulator,
  computeRevenueSnapshot,
  scoreClient,
  scoreOpportunity,
} from '../utils/growthMath';

type GrowthTab = 'revenue' | 'calculators' | 'playbooks' | 'scale' | 'potential';

interface GrowthPotentialViewProps {
  state: WorkspaceState;
  onUpdateGrowth: (updater: (prev: GrowthData) => GrowthData) => void;
  onOpenChatWithPrompt: (prompt: string, agentId?: AgentId) => void;
  onOpenContentStudio: () => void;
  onNotify: (msg: string) => void;
}

export const GrowthPotentialView: React.FC<GrowthPotentialViewProps> = ({
  state,
  onUpdateGrowth,
  onOpenChatWithPrompt,
  onOpenContentStudio,
  onNotify,
}) => {
  const { t, formatCurrency, formatNumber, locale, timezone } = useI18n();
  const growth = state.growth || createDefaultGrowthData();
  const [tab, setTab] = useState<GrowthTab>('revenue');

  const parseDec = (raw: string, min: number, max: number, fallback = min): number => {
    const cleaned = raw.replace(',', '.').trim();
    if (!cleaned) return fallback;
    const n = Number(cleaned);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  // Calculator state
  const [calcPrice, setCalcPrice] = useState(state.products[0]?.price || 297);
  const [calcCost, setCalcCost] = useState(state.products[0]?.cost || 60);
  const [calcMinMargin, setCalcMinMargin] = useState(40);
  const [beFixed, setBeFixed] = useState(1200);
  const [fnVisitors, setFnVisitors] = useState(1000);
  const [fnLeadPct, setFnLeadPct] = useState(5);
  const [fnQualPct, setFnQualPct] = useState(50);
  const [fnPropPct, setFnPropPct] = useState(60);
  const [fnClosePct, setFnClosePct] = useState(25);
  const [fnTicket, setFnTicket] = useState(450);
  const [cacSpend, setCacSpend] = useState(0);
  const [cacCustomers, setCacCustomers] = useState(4);
  const [cacArpu, setCacArpu] = useState(150);
  const [cacMarginPct, setCacMarginPct] = useState(70);
  const [cacMonths, setCacMonths] = useState(6);

  // New form inputs
  const [newActionTitle, setNewActionTitle] = useState('');
  const [newActionImpact, setNewActionImpact] = useState(4);
  const [newActionEffort, setNewActionEffort] = useState(2);
  const [newActionUrgency, setNewActionUrgency] = useState(4);

  const [newExp, setNewExp] = useState({
    hypothesis: '',
    metric: '',
    impact: 7,
    confidence: 7,
    ease: 7,
  });

  const [newAff, setNewAff] = useState({ name: '', channel: '', commissionPct: 20 });

  const [newGoal, setNewGoal] = useState({
    title: '',
    horizon: '90_dias' as PersonalGoal['horizon'],
    category: 'ingresos' as PersonalGoal['category'],
    targetValue: 100,
    unit: '%',
    linkedAction: '',
  });

  const [newSkill, setNewSkill] = useState({ name: '', targetHoursWeek: 2, nextPractice: '' });
  const [newHabit, setNewHabit] = useState('');
  const [newDeepWork, setNewDeepWork] = useState({ topic: '', minutes: 50, focusRating: 4 });
  const [newDecision, setNewDecision] = useState({
    decision: '',
    assumption: '',
    expectedOutcome: '',
  });

  // Proposal / Landing builders
  const [propClientId, setPropClientId] = useState(state.clients[0]?.id || '');
  const [propProductId, setPropProductId] = useState(state.products[0]?.id || '');
  const [propDiscount, setPropDiscount] = useState(0);
  const [propNotes, setPropNotes] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [consentChecked, setConsentChecked] = useState<Record<string, boolean>>({});

  const snap = useMemo(
    () =>
      computeRevenueSnapshot(
        state.sales,
        state.opportunities,
        state.products,
        growth.forecast
      ),
    [state.sales, state.opportunities, state.products, growth.forecast]
  );

  const pmResult = useMemo(
    () => calcPriceMargin(calcPrice, calcCost, calcMinMargin),
    [calcPrice, calcCost, calcMinMargin]
  );
  const beResult = useMemo(
    () => calcBreakEven(beFixed, calcPrice, calcCost),
    [beFixed, calcPrice, calcCost]
  );
  const fnResult = useMemo(
    () => calcFunnel(fnVisitors, fnLeadPct, fnQualPct, fnPropPct, fnClosePct, fnTicket),
    [fnVisitors, fnLeadPct, fnQualPct, fnPropPct, fnClosePct, fnTicket]
  );
  const cacResult = useMemo(
    () => calcCacLtv(cacSpend, cacCustomers, cacArpu, cacMarginPct, cacMonths),
    [cacSpend, cacCustomers, cacArpu, cacMarginPct, cacMonths]
  );
  const saasResult = useMemo(() => calcSaasSimulator(growth.saasSim), [growth.saasSim]);

  const prioritizedActions = useMemo(
    () =>
      [...growth.dailyActions].sort(
        (a, b) =>
          Number(a.done) - Number(b.done) ||
          calcActionPriority(b.impact, b.effort, b.urgency) -
            calcActionPriority(a.impact, a.effort, a.urgency)
      ),
    [growth.dailyActions]
  );

  const scoredOpps = useMemo(
    () =>
      state.opportunities
        .filter((o) => o.stage !== 'ganada' && o.stage !== 'perdida')
        .map((o) => ({ opp: o, score: scoreOpportunity(o) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5),
    [state.opportunities]
  );

  const scoredClients = useMemo(
    () =>
      state.clients
        .map((c) => ({ client: c, score: scoreClient(c, state.opportunities) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 6),
    [state.clients, state.opportunities]
  );

  const bundleIdeas = useMemo(() => {
    const active = [...state.products].filter((p) => p.price > 0).sort((a, b) => b.price - a.price);
    if (active.length === 0) return [];
    const pairs: Array<{ title: string; price: number; saving: number; note: string }> = [];
    if (active.length >= 2) {
      const sum = active[0].price + active[1].price;
      const bundled = Math.round(sum * 0.9);
      pairs.push({
        title: `${active[0].name} + ${active[1].name}`,
        price: bundled,
        saving: Math.max(0, Math.round(sum - bundled)),
        note: t('gp.bundleCrossSell'),
      });
    }
    const lowTicket = active[active.length - 1];
    pairs.push({
      title: `${lowTicket.name} × 3`,
      price: Math.round(lowTicket.price * 2.7),
      saving: Math.round(lowTicket.price * 0.3),
      note: t('gp.bundleVolume'),
    });
    return pairs;
  }, [state.products, t]);

  const calendar30 = useMemo(() => {
    const catalog =
      state.products.length > 0
        ? state.products.map((p) => p.name)
        : state.businesses.length > 0
          ? state.businesses.map((b) => b.name)
          : ['BUSINESS AI'];
    const angles = [
      { key: 'pain', pillar: t('gp.cal8.pain'), topic: (prod: string) => t('gp.cal8.painTopic', { prod }), cta: t('gp.cal8.ctaReply') },
      { key: 'proof', pillar: t('gp.cal8.proof'), topic: (prod: string) => t('gp.cal8.proofTopic', { prod }), cta: t('gp.cal8.ctaCase') },
      { key: 'objection', pillar: t('gp.cal8.objection'), topic: (prod: string) => t('gp.cal8.objectionTopic', { prod }), cta: t('gp.cal8.ctaFaq') },
      { key: 'offer', pillar: t('gp.cal8.offer'), topic: (prod: string) => t('gp.cal8.offerTopic', { prod }), cta: t('gp.cal8.ctaBook') },
      { key: 'urgency', pillar: t('gp.cal8.urgency'), topic: (prod: string) => t('gp.cal8.urgencyTopic', { prod }), cta: t('gp.cal8.ctaSlots') },
      { key: 'edu', pillar: t('gp.cal8.edu'), topic: (prod: string) => t('gp.cal8.eduTopic', { prod }), cta: t('gp.cal8.ctaSave') },
      { key: 'compare', pillar: t('gp.cal8.compare'), topic: (prod: string) => t('gp.cal8.compareTopic', { prod }), cta: t('gp.cal8.ctaChecklist') },
      { key: 'bts', pillar: t('gp.cal8.bts'), topic: (prod: string) => t('gp.cal8.btsTopic', { prod }), cta: t('gp.cal8.ctaDm') },
    ];
    const now = new Date();
    const dateFmt = new Intl.DateTimeFormat(locale, {
      timeZone: timezone,
      month: 'short',
      day: 'numeric',
    });
    return Array.from({ length: 30 }, (_, idx) => {
      const d = new Date(now.getTime() + idx * 86_400_000);
      const prod = catalog[idx % catalog.length];
      const angle = angles[(idx + Math.floor(idx / 8) * 3) % angles.length];
      return {
        day: idx + 1,
        dateLabel: dateFmt.format(d),
        product: prod,
        pillar: angle.pillar,
        topic: angle.topic(prod),
        cta: angle.cta,
      };
    });
  }, [state.products, state.businesses, t, locale, timezone]);

  const fullCalendarText = useMemo(
    () =>
      calendar30
        .map(
          (d) =>
            `${t('gp.dayNum', { day: d.day })} (${d.dateLabel}) — [${d.pillar}] ${d.product}\n${d.topic}\nCTA: ${d.cta}`
        )
        .join('\n\n'),
    [calendar30, t]
  );

  const copyText = async (key: string, text: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        onNotify(t('common.copied'));
        setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
      } else {
        onNotify(t('tr.copyFallback'));
      }
    } catch {
      onNotify(t('tr.copyFallback'));
    }
  };

  const selectedClient = state.clients.find((c) => c.id === propClientId) || state.clients[0];
  const selectedProd = state.products.find((p) => p.id === propProductId) || state.products[0];
  const clampedPropDiscount = Math.min(80, Math.max(0, Number.isFinite(propDiscount) ? propDiscount : 0));
  const propFinalPrice = selectedProd
    ? Math.max(0, selectedProd.price * (1 - clampedPropDiscount / 100))
    : 0;
  const propMarginAfterDiscount =
    selectedProd && propFinalPrice > 0
      ? ((propFinalPrice - Math.max(0, selectedProd.cost)) / propFinalPrice) * 100
      : 0;
  const propBreaksMinMargin =
    Boolean(selectedProd) &&
    selectedProd.price > 0 &&
    clampedPropDiscount > 0 &&
    propMarginAfterDiscount < calcMinMargin;

  const proposalText = `${t('gp.propHeader')}\n${t('gp.propClient')}: ${selectedClient?.name || '—'} (${selectedClient?.company || '—'})\n${t('gp.propOffer')}: ${selectedProd?.name || '—'}\n${t('gp.propPrice')}: ${formatCurrency(propFinalPrice)}${clampedPropDiscount > 0 ? ` (-${clampedPropDiscount}%)` : ''}\n${selectedProd?.description || ''}\n${propNotes ? `\n${propNotes}` : ''}\n\n${t('gp.propFooter')}`;

  const landingText = `${state.businesses[0]?.name || 'BUSINESS AI'}\n\n# ${selectedProd?.name || state.businesses[0]?.name || 'Core Offer'}\n${state.businesses[0]?.valueProposition || ''}\n\n• ${t('gp.landBullet1')}\n• ${t('gp.landBullet2')}\n• ${t('gp.landBullet3')}\n\n${t('gp.propPrice')}: ${formatCurrency(selectedProd?.price || 0)}\nCTA: ${t('gp.landCta')}`;

  const waitlistText = `${t('gp.waitlistTitle')}\n${t('gp.waitlistBody')}\n\nFree: ${formatCurrency(0)} · Pro: ${formatCurrency(growth.saasSim.proPrice)}/${t('gp.perMonth')} · Agency: ${formatCurrency(growth.saasSim.agencyPrice)}/${t('gp.perMonth')}\n${t('gp.waitlistCta')}`;

  const isDemo = state.isDemoData !== false && !growth.isUserEdited;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t('gp.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{t('gp.subtitle')}</p>
        </div>

        <span
          className={`self-start px-3 py-1.5 rounded-xl text-xs font-medium border ${
            isDemo
              ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
              : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {isDemo ? t('gp.demoBadge') : t('gp.ownDataBadge')}
        </span>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-800 overflow-x-auto max-w-full">
        {(
          [
            ['revenue', t('gp.tab.revenue')],
            ['calculators', t('gp.tab.calculators')],
            ['playbooks', t('gp.tab.playbooks')],
            ['scale', t('gp.tab.scale')],
            ['potential', t('gp.tab.potential')],
          ] as Array<[GrowthTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === id
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: REVENUE & FORECAST */}
      {tab === 'revenue' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: t('gp.kpiWeighted'), value: formatCurrency(snap.weightedPipeline), sub: `${t('gp.kpiRaw')}: ${formatCurrency(snap.rawPipeline)}` },
              { label: t('gp.kpiAvgTicket'), value: formatCurrency(snap.avgTicket), sub: `${snap.paidCount} ${t('gp.salesPaid')}` },
              { label: t('gp.kpiAvgMargin'), value: `${Math.round(snap.avgMarginPct)}%`, sub: t('gp.formulaMargin') },
              { label: t('gp.kpiWinRate'), value: `${Math.round(snap.winRatePct)}%`, sub: `${snap.wonCount} / ${snap.wonCount + snap.lostCount}` },
              { label: t('gp.kpiRecurring'), value: formatCurrency(snap.potentialRecurring), sub: t('gp.estimateOnly') },
            ].map((k) => (
              <div key={k.label} className="business-glass rounded-2xl p-4">
                <p className="text-[11px] font-medium text-slate-400">{k.label}</p>
                <p className="mt-1.5 text-xl font-mono font-semibold text-white tabular-nums">
                  {k.value}
                </p>
                <p className="mt-1 text-[11px] text-cyan-300/85 leading-snug">{k.sub}</p>
              </div>
            ))}
          </div>

          {/* Forecast */}
          <section className="business-glass rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-cyan-300" />
                  <span>{t('gp.forecastTitle')}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{t('gp.forecastFormula')}</p>
              </div>
              <span className="text-[11px] text-amber-200/90">{t('gp.estimateDisclaimer')}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  ['conservativeFactor', t('gp.scenarioCons'), snap.conservativeForecast, 'text-slate-200'],
                  ['baseFactor', t('gp.scenarioBase'), snap.baseForecast, 'text-cyan-300'],
                  ['optimisticFactor', t('gp.scenarioOpt'), snap.optimisticForecast, 'text-emerald-300'],
                ] as const
              ).map(([field, label, amount, color]) => (
                <div key={field} className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-2">
                  <p className="text-xs font-medium text-slate-400">{label}</p>
                  <p className={`text-2xl font-mono font-semibold tabular-nums ${color}`}>
                    {formatCurrency(amount)}
                  </p>
                  <label className="flex items-center justify-between text-[11px] text-slate-400 gap-2">
                    <span>{t('gp.multiplier')}</span>
                    <input
                      type="number"
                      lang="en-US"
                      min="0.1"
                      max="5"
                      step="0.05"
                      value={growth.forecast[field]}
                      onChange={(e) => {
                        const v = parseDec(e.target.value, 0.1, 5, 0.1);
                        onUpdateGrowth((g) => ({ ...g, forecast: { ...g.forecast, [field]: v } }));
                      }}
                      className="w-20 min-h-[32px] rounded-lg bg-slate-900 border border-slate-700 px-2 text-xs font-mono text-white text-right"
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>

          {/* Today's 3 Prioritized Actions */}
          <section className="business-glass rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-display font-semibold text-white">
                  {t('gp.todayTitle')}
                </h2>
                <p className="text-xs text-slate-400">{t('gp.todaySub')}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenChatWithPrompt(
                    t('gp.askChatZeroSpend'),
                    'finanzas'
                  )
                }
                className="min-h-[36px] px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-semibold text-cyan-100 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{t('gp.askBusinessBtn')}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {prioritizedActions.map((act) => {
                const prio = calcActionPriority(act.impact, act.effort, act.urgency);
                return (
                  <div
                    key={act.id}
                    className="rounded-xl bg-slate-950/65 border border-slate-800/90 p-3.5 space-y-2"
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={act.done}
                        onChange={(e) =>
                          onUpdateGrowth((g) => ({
                            ...g,
                            dailyActions: g.dailyActions.map((x) =>
                              x.id === act.id ? { ...x, done: e.target.checked } : x
                            ),
                          }))
                        }
                        className="mt-1 h-4 w-4 accent-cyan-400 cursor-pointer shrink-0"
                        aria-label={act.title}
                      />
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium ${act.done ? 'text-slate-500 line-through' : 'text-white'}`}>
                          {act.title}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                          {t('gp.scoreLabel')}: {prio} · I:{act.impact} · E:{act.effort} · U:{act.urgency}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={t('common.delete')}
                        onClick={() =>
                          onUpdateGrowth((g) => ({
                            ...g,
                            dailyActions: g.dailyActions.filter((x) => x.id !== act.id),
                          }))
                        }
                        className="min-w-[32px] min-h-[32px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={act.resultNote}
                      onChange={(e) =>
                        onUpdateGrowth((g) => ({
                          ...g,
                          dailyActions: g.dailyActions.map((x) =>
                            x.id === act.id ? { ...x, resultNote: e.target.value } : x
                          ),
                        }))
                      }
                      placeholder={t('gp.resultPlaceholder')}
                      className="w-full min-h-[34px] rounded-lg bg-slate-900/90 border border-slate-800 px-3 text-xs text-slate-200 placeholder:text-slate-500"
                    />
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newActionTitle.trim()) return;
                onUpdateGrowth((g) => ({
                  ...g,
                  dailyActions: [
                    ...g.dailyActions,
                    {
                      id: `da-${Date.now()}`,
                      title: newActionTitle.trim(),
                      impact: newActionImpact,
                      effort: newActionEffort,
                      urgency: newActionUrgency,
                      done: false,
                      resultNote: '',
                    },
                  ],
                }));
                setNewActionTitle('');
              }}
              className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-2"
            >
              <input
                type="text"
                value={newActionTitle}
                onChange={(e) => setNewActionTitle(e.target.value)}
                placeholder={t('gp.addActionPh')}
                className="md:col-span-6 min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white"
              />
              <select aria-label="Impact" value={newActionImpact} onChange={(e) => setNewActionImpact(Number(e.target.value))} className="md:col-span-2 min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-2 text-xs text-slate-200">
                {[1,2,3,4,5].map((n) => <option key={n} value={n}>I: {n}</option>)}
              </select>
              <select aria-label="Effort" value={newActionEffort} onChange={(e) => setNewActionEffort(Number(e.target.value))} className="md:col-span-1 min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-2 text-xs text-slate-200">
                {[1,2,3,4,5].map((n) => <option key={n} value={n}>E: {n}</option>)}
              </select>
              <select aria-label="Urgency" value={newActionUrgency} onChange={(e) => setNewActionUrgency(Number(e.target.value))} className="md:col-span-1 min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-2 text-xs text-slate-200">
                {[1,2,3,4,5].map((n) => <option key={n} value={n}>U: {n}</option>)}
              </select>
              <button type="submit" className="md:col-span-2 min-h-[40px] rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-xs font-semibold text-cyan-100 inline-flex items-center justify-center gap-1 cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
                <span>{t('common.add')}</span>
              </button>
            </form>
          </section>

          {/* Opportunity & Client Scoring */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="business-glass rounded-2xl p-5 space-y-3">
              <h3 className="text-base font-display font-semibold text-white">{t('gp.oppScoreTitle')}</h3>
              {scoredOpps.length === 0 ? (
                <p className="text-xs text-slate-400">{t('gp.emptyOpps')}</p>
              ) : (
                <div className="divide-y divide-slate-800/80">
                  {scoredOpps.map(({ opp, score }) => (
                    <div key={opp.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{opp.title}</p>
                        <p className="text-[11px] text-slate-400">
                          {formatCurrency(opp.value)} · {opp.probability}% · {t(`crm.stage.${opp.stage}`)}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums shrink-0">
                        {score}/100
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="business-glass rounded-2xl p-5 space-y-3">
              <h3 className="text-base font-display font-semibold text-white">{t('gp.cliScoreTitle')}</h3>
              {scoredClients.length === 0 ? (
                <p className="text-xs text-slate-400">{t('gp.emptyClients')}</p>
              ) : (
                <div className="divide-y divide-slate-800/80">
                  {scoredClients.map(({ client, score }) => (
                    <div key={client.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{client.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {client.status === 'vip' || client.status === 'activo'
                            ? t('gp.nextUpsell')
                            : t('gp.nextReactivate')}{' '}
                          · {formatCurrency(client.totalSpent)}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-violet-300 tabular-nums shrink-0">
                        {score}/100
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: CALCULATORS */}
      {tab === 'calculators' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="business-glass rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-display font-semibold text-white">{t('gp.calcMarginTitle')}</h2>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">{t('biz.fieldPrice')}</span>
                <input type="number" lang="en-US" min="0" step="any" value={calcPrice} onChange={(e) => setCalcPrice(parseDec(e.target.value, 0, 10_000_000, 0))} className="w-full min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 font-mono text-white" />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">{t('biz.fieldCost')}</span>
                <input type="number" lang="en-US" min="0" step="any" value={calcCost} onChange={(e) => setCalcCost(parseDec(e.target.value, 0, 10_000_000, 0))} className="w-full min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 font-mono text-white" />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">{t('gp.minMarginPct')}</span>
                <input type="number" lang="en-US" min="0" max="95" step="any" value={calcMinMargin} onChange={(e) => setCalcMinMargin(parseDec(e.target.value, 0, 95, 0))} className="w-full min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 font-mono text-white" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-800">
              <div><p className="text-slate-400">{t('gp.grossProfit')}</p><p className="font-mono text-lg text-white tabular-nums">{formatCurrency(pmResult.grossProfit)}</p></div>
              <div><p className="text-slate-400">{t('gp.marginPct')}</p><p className="font-mono text-lg text-cyan-300 tabular-nums">{pmResult.valid ? `${pmResult.marginPct.toFixed(1)}%` : '—'}</p></div>
              <div><p className="text-slate-400">{t('gp.maxDiscount')}</p><p className="font-mono text-lg text-amber-300 tabular-nums">{pmResult.valid ? `${pmResult.maxDiscountPct.toFixed(1)}%` : '—'}</p></div>
              <div><p className="text-slate-400">{t('gp.minSafePrice')}</p><p className="font-mono text-lg text-emerald-300 tabular-nums">{formatCurrency(pmResult.minSafePrice)}</p></div>
            </div>
            {!pmResult.valid && <p className="text-xs text-amber-300">{t('gp.priceInvalid')}</p>}
          </section>

          <section className="business-glass rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-display font-semibold text-white">{t('gp.calcBeTitle')}</h2>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">{t('gp.fixedCosts')}</span>
              <input type="number" lang="en-US" min="0" step="any" value={beFixed} onChange={(e) => setBeFixed(parseDec(e.target.value, 0, 10_000_000, 0))} className="w-full min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-3 font-mono text-white" />
            </label>
            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-800">
              <div><p className="text-slate-400">{t('gp.unitsNeeded')}</p><p className="font-mono text-lg text-white tabular-nums">{beResult.feasible ? formatNumber(beResult.unitsNeeded) : '—'}</p></div>
              <div><p className="text-slate-400">{t('gp.revenueNeeded')}</p><p className="font-mono text-lg text-cyan-300 tabular-nums">{beResult.feasible ? formatCurrency(beResult.revenueNeeded) : '—'}</p></div>
            </div>
            {!beResult.feasible && <p className="text-xs text-amber-300">{t('gp.beInvalid')}</p>}
          </section>

          <section className="business-glass rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-display font-semibold text-white">{t('gp.calcFunnelTitle')}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <label className="space-y-1"><span className="text-slate-400">{t('gp.fnVisitors')}</span><input type="number" lang="en-US" min="0" value={fnVisitors} onChange={(e) => setFnVisitors(parseDec(e.target.value, 0, 100_000_000, 0))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
              <label className="space-y-1"><span className="text-slate-400">{t('gp.fnLeadPct')}</span><input type="number" lang="en-US" min="0" max="100" step="any" value={fnLeadPct} onChange={(e) => setFnLeadPct(parseDec(e.target.value, 0, 100, 0))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
              <label className="space-y-1"><span className="text-slate-400">{t('gp.fnQualPct')}</span><input type="number" lang="en-US" min="0" max="100" step="any" value={fnQualPct} onChange={(e) => setFnQualPct(parseDec(e.target.value, 0, 100, 0))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
              <label className="space-y-1"><span className="text-slate-400">{t('gp.fnPropPct')}</span><input type="number" lang="en-US" min="0" max="100" step="any" value={fnPropPct} onChange={(e) => setFnPropPct(parseDec(e.target.value, 0, 100, 0))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
              <label className="space-y-1"><span className="text-slate-400">{t('gp.fnClosePct')}</span><input type="number" lang="en-US" min="0" max="100" step="any" value={fnClosePct} onChange={(e) => setFnClosePct(parseDec(e.target.value, 0, 100, 0))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
              <label className="space-y-1"><span className="text-slate-400">{t('gp.kpiAvgTicket')}</span><input type="number" lang="en-US" min="0" step="any" value={fnTicket} onChange={(e) => setFnTicket(parseDec(e.target.value, 0, 10_000_000, 0))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
            </div>
            <p className="text-xs text-slate-300 font-mono tabular-nums pt-2 border-t border-slate-800">
              {fnResult.leads} leads → {fnResult.qualified} → {fnResult.proposals} → <strong className="text-emerald-300">{fnResult.salesCount} ({formatCurrency(fnResult.estimatedRevenue)})</strong>
            </p>
            <p className="text-[11px] text-slate-400">{t('gp.pctClampedHint')}</p>
          </section>

          <section className="business-glass rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-display font-semibold text-white">{t('gp.calcCacTitle')}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <label className="space-y-1"><span className="text-slate-400">{t('gp.cacSpend')}</span><input type="number" lang="en-US" min="0" step="any" value={cacSpend} onChange={(e) => setCacSpend(parseDec(e.target.value, 0, 10_000_000, 0))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
              <label className="space-y-1"><span className="text-slate-400">{t('gp.cacCustomers')}</span><input type="number" lang="en-US" min="0" value={cacCustomers} onChange={(e) => setCacCustomers(parseDec(e.target.value, 0, 1_000_000, 0))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
              <label className="space-y-1"><span className="text-slate-400">{t('gp.cacArpu')}</span><input type="number" lang="en-US" min="0" step="any" value={cacArpu} onChange={(e) => setCacArpu(parseDec(e.target.value, 0, 10_000_000, 0))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
              <label className="space-y-1"><span className="text-slate-400">{t('gp.marginPct')}</span><input type="number" lang="en-US" min="0" max="100" step="any" value={cacMarginPct} onChange={(e) => setCacMarginPct(parseDec(e.target.value, 0, 100, 0))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
              <label className="space-y-1"><span className="text-slate-400">{t('gp.cacMonths')}</span><input type="number" lang="en-US" min="0" step="any" value={cacMonths} onChange={(e) => setCacMonths(parseDec(e.target.value, 0, 600, 0))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-2 border-t border-slate-800">
              <div><p className="text-slate-400">CAC</p><p className="font-mono text-base text-white tabular-nums">{cacResult.hasData ? formatCurrency(cacResult.cac) : '—'}</p></div>
              <div><p className="text-slate-400">LTV</p><p className="font-mono text-base text-cyan-300 tabular-nums">{cacResult.hasData ? formatCurrency(cacResult.ltv) : '—'}</p></div>
              <div>
                <p className="text-slate-400">LTV/CAC</p>
                <p className="font-mono text-base text-emerald-300 tabular-nums">
                  {!cacResult.hasData ? '—' : cacResult.ratio !== null ? `${cacResult.ratio.toFixed(1)}x` : t('gp.noCac')}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{t('gp.paybackLabel')}</p>
                <p className="font-mono text-base text-violet-300 tabular-nums">
                  {!cacResult.hasData ? '—' : !cacResult.hasCac ? '0m' : cacResult.paybackMonths !== null ? `${cacResult.paybackMonths.toFixed(1)}m` : '—'}
                </p>
              </div>
            </div>
            {!cacResult.hasData && <p className="text-xs text-amber-300">{t('gp.cacNoCustomers')}</p>}
            {cacResult.hasData && !cacResult.hasCac && <p className="text-xs text-cyan-200/90">{t('gp.noCacHint')}</p>}
          </section>
        </div>
      )}

      {/* TAB 3: PLAYBOOKS (Follow-ups, Bundles, Templates, Proposals, Landing, 30-day calendar) */}
      {tab === 'playbooks' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Bundles / Upsells */}
            <section className="business-glass rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-display font-semibold text-white">{t('gp.bundlesTitle')}</h2>
              {bundleIdeas.length === 0 ? (
                <p className="text-xs text-slate-400">{t('gp.emptyProducts')}</p>
              ) : (
                bundleIdeas.map((b, i) => (
                  <div key={i} className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-1">
                    <p className="text-sm font-semibold text-white">{b.title}</p>
                    <p className="text-xs text-cyan-300 font-mono tabular-nums">
                      {formatCurrency(b.price)} ({t('gp.saveAmount', { amount: formatCurrency(b.saving) })})
                    </p>
                    <p className="text-xs text-slate-400">{b.note}</p>
                  </div>
                ))
              )}
            </section>

            {/* Ethical Follow-up & Templates */}
            <section className="business-glass rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-display font-semibold text-white">{t('gp.templatesTitle')}</h2>
              <p className="text-xs text-slate-400">{t('gp.consentNote')}</p>
              {[
                ['react', t('gp.tplReactTitle'), t('gp.tplReactBody')],
                ['ref', t('gp.tplRefTitle'), t('gp.tplRefBody')],
                ['rev', t('gp.tplRevTitle'), t('gp.tplRevBody')],
              ].map(([k, title, body]) => {
                const consented = Boolean(consentChecked[k]);
                return (
                  <div key={k} className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-white">{title}</p>
                      <button
                        type="button"
                        onClick={() => {
                          if (!consented) {
                            onNotify(t('gp.consentRequired'));
                            return;
                          }
                          void copyText(k, body);
                        }}
                        className={`min-h-[30px] px-2.5 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                          consented
                            ? 'bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/35 text-cyan-100'
                            : 'bg-white/5 border border-slate-700 text-slate-400 hover:text-amber-200'
                        }`}
                      >
                        {copiedKey === k ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{t('common.copy')}</span>
                      </button>
                    </div>
                    <p className="text-xs text-slate-300 whitespace-pre-line">{body}</p>
                    <label className="flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consented}
                        onChange={(e) => setConsentChecked((prev) => ({ ...prev, [k]: e.target.checked }))}
                        className="accent-cyan-400"
                      />
                      <span>{t('gp.consentConfirm')}</span>
                    </label>
                    {!consented && (
                      <p className="text-[10px] text-amber-300/85">{t('gp.consentRequired')}</p>
                    )}
                  </div>
                );
              })}
            </section>
          </div>

          {/* Proposal + Landing builders */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="business-glass rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-display font-semibold text-white">{t('gp.propTitle')}</h2>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <select aria-label={t('gp.propClient')} value={propClientId} onChange={(e) => setPropClientId(e.target.value)} className="min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-2 text-white">
                  {state.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select aria-label={t('gp.propOffer')} value={propProductId} onChange={(e) => setPropProductId(e.target.value)} className="min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-2 text-white">
                  {state.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input type="number" lang="en-US" min="0" max="80" step="any" value={propDiscount} onChange={(e) => setPropDiscount(parseDec(e.target.value, 0, 80, 0))} placeholder={t('gp.discountPct')} aria-label={t('gp.discountPct')} className="min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 text-white font-mono" />
                <input type="text" value={propNotes} onChange={(e) => setPropNotes(e.target.value)} placeholder={t('gp.propNotesPh')} aria-label={t('gp.propNotesPh')} className="min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 text-white" />
              </div>
              {propBreaksMinMargin && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                  {t('gp.propMarginWarn', {
                    margin: propMarginAfterDiscount.toFixed(1),
                    floor: calcMinMargin.toFixed(0),
                  })}
                </div>
              )}
              <pre className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 text-xs text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">{proposalText}</pre>
              <button type="button" onClick={() => copyText('proposal', proposalText)} className="min-h-[38px] px-4 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-xs font-semibold text-cyan-100 inline-flex items-center gap-1.5 cursor-pointer">
                <Copy className="w-3.5 h-3.5" />
                <span>{t('gp.copyProposal')}</span>
              </button>
            </section>

            <section className="business-glass rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-display font-semibold text-white">{t('gp.landTitle')}</h2>
              <pre className="rounded-xl bg-slate-950/80 border border-slate-800 p-3.5 text-xs text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">{landingText}</pre>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => copyText('landing', landingText)} className="min-h-[38px] px-4 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-xs font-semibold text-cyan-100 inline-flex items-center gap-1.5 cursor-pointer">
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t('gp.copyLanding')}</span>
                </button>
                <button type="button" onClick={onOpenContentStudio} className="min-h-[38px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer">
                  <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />
                  <span>{t('gp.openStudio')}</span>
                </button>
              </div>
            </section>
          </div>

          {/* 30-day calendar */}
          <section className="business-glass rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-display font-semibold text-white">{t('gp.cal30Title')}</h2>
              <button
                type="button"
                onClick={() => copyText('cal30-all', fullCalendarText)}
                className="min-h-[34px] px-3 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/35 text-xs font-semibold text-cyan-100 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedKey === 'cal30-all' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{t('gp.copyFullPlan')}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[28rem] overflow-y-auto pr-1">
              {calendar30.map((d) => {
                const dayKey = `cal-d-${d.day}`;
                const dayText = `${t('gp.dayNum', { day: d.day })} (${d.dateLabel}) — [${d.pillar}] ${d.product}\n${d.topic}\nCTA: ${d.cta}`;
                return (
                  <div key={d.day} className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 text-xs space-y-1.5 flex flex-col justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono text-cyan-300 font-semibold">
                          {t('gp.dayNum', { day: d.day })} · <span className="text-slate-400 font-normal">{d.dateLabel}</span>
                        </p>
                        <button
                          type="button"
                          aria-label={`${t('common.copy')} ${t('gp.dayNum', { day: d.day })}`}
                          onClick={() => copyText(dayKey, dayText)}
                          className="min-w-[26px] min-h-[26px] rounded-md bg-white/5 hover:bg-white/10 text-slate-300 hover:text-cyan-200 inline-flex items-center justify-center cursor-pointer"
                        >
                          {copiedKey === dayKey ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                      <p className="font-medium text-white">{d.pillar} · <span className="text-slate-300 font-normal">{d.product}</span></p>
                      <p className="text-slate-400 leading-snug">{d.topic}</p>
                    </div>
                    <p className="text-[11px] text-fuchsia-300 pt-1 border-t border-slate-800/70">CTA: {d.cta}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: EXPERIMENTS & SAAS MONETIZATION */}
      {tab === 'scale' && (
        <div className="space-y-6">
          <section className="business-glass rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-violet-300" />
              <span>{t('gp.expTitle')}</span>
            </h2>
            <div className="space-y-2.5">
              {growth.experiments.map((exp) => (
                <div key={exp.id} className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-semibold text-white">{exp.hypothesis}</p>
                    <p className="text-[11px] text-slate-400 font-mono">
                      {exp.metric} · ICE: <span className="text-cyan-300 font-semibold">{calcIceScore(exp.impact, exp.confidence, exp.ease)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={exp.hypothesis}
                      value={exp.status}
                      onChange={(e) =>
                        onUpdateGrowth((g) => ({
                          ...g,
                          experiments: g.experiments.map((x) =>
                            x.id === exp.id ? { ...x, status: e.target.value as GrowthExperiment['status'] } : x
                          ),
                        }))
                      }
                      className="min-h-[34px] rounded-lg bg-slate-900 border border-slate-700 px-2 text-xs text-slate-200"
                    >
                      <option value="idea">{t('gp.exp.idea')}</option>
                      <option value="en_curso">{t('gp.exp.running')}</option>
                      <option value="ganado">{t('gp.exp.won')}</option>
                      <option value="descartado">{t('gp.exp.dropped')}</option>
                    </select>
                    <button
                      type="button"
                      aria-label={t('common.delete')}
                      onClick={() =>
                        onUpdateGrowth((g) => ({
                          ...g,
                          experiments: g.experiments.filter((x) => x.id !== exp.id),
                        }))
                      }
                      className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newExp.hypothesis.trim()) return;
                onUpdateGrowth((g) => ({
                  ...g,
                  experiments: [
                    {
                      id: `exp-${Date.now()}`,
                      hypothesis: newExp.hypothesis.trim(),
                      metric: newExp.metric.trim() || t('gp.defaultMetric'),
                      impact: newExp.impact,
                      confidence: newExp.confidence,
                      ease: newExp.ease,
                      status: 'idea',
                      result: '',
                      createdAt: new Date().toISOString().slice(0, 10),
                    },
                    ...g.experiments,
                  ],
                }));
                setNewExp({ hypothesis: '', metric: '', impact: 7, confidence: 7, ease: 7 });
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2"
            >
              <input value={newExp.hypothesis} onChange={(e) => setNewExp({ ...newExp, hypothesis: e.target.value })} placeholder={t('gp.expHypPh')} className="sm:col-span-6 min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white" />
              <input value={newExp.metric} onChange={(e) => setNewExp({ ...newExp, metric: e.target.value })} placeholder={t('gp.expMetricPh')} className="sm:col-span-4 min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white" />
              <button type="submit" className="sm:col-span-2 min-h-[38px] rounded-xl bg-violet-500/25 border border-violet-400/40 text-xs font-semibold text-violet-100 cursor-pointer">{t('common.add')}</button>
            </form>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="business-glass rounded-2xl p-5 space-y-4">
              <h2 className="text-base font-display font-semibold text-white">{t('gp.saasTitle')}</h2>
              <p className="text-xs text-slate-400">{t('gp.saasNoCharge')}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <label className="space-y-1"><span className="text-slate-400">{t('gp.freeUsers')}</span><input type="number" min="0" value={growth.saasSim.freeUsers} onChange={(e) => onUpdateGrowth((g) => ({ ...g, saasSim: { ...g.saasSim, freeUsers: Number(e.target.value) } }))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
                <label className="space-y-1"><span className="text-slate-400">Pro ($)</span><input type="number" min="0" value={growth.saasSim.proPrice} onChange={(e) => onUpdateGrowth((g) => ({ ...g, saasSim: { ...g.saasSim, proPrice: Number(e.target.value) } }))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
                <label className="space-y-1"><span className="text-slate-400">Pro (%)</span><input type="number" min="0" max="100" step="0.5" value={growth.saasSim.proConversionPct} onChange={(e) => onUpdateGrowth((g) => ({ ...g, saasSim: { ...g.saasSim, proConversionPct: Number(e.target.value) } }))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
                <label className="space-y-1"><span className="text-slate-400">Agency ($)</span><input type="number" min="0" value={growth.saasSim.agencyPrice} onChange={(e) => onUpdateGrowth((g) => ({ ...g, saasSim: { ...g.saasSim, agencyPrice: Number(e.target.value) } }))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
                <label className="space-y-1"><span className="text-slate-400">Agency (%)</span><input type="number" min="0" max="100" step="0.5" value={growth.saasSim.agencyConversionPct} onChange={(e) => onUpdateGrowth((g) => ({ ...g, saasSim: { ...g.saasSim, agencyConversionPct: Number(e.target.value) } }))} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 font-mono text-white" /></label>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800 text-xs">
                <div><p className="text-slate-400">MRR ({t('gp.estimateOnly')})</p><p className="text-xl font-mono text-cyan-300 font-semibold tabular-nums">{formatCurrency(saasResult.mrr)}</p></div>
                <div><p className="text-slate-400">ARR ({t('gp.estimateOnly')})</p><p className="text-xl font-mono text-emerald-300 font-semibold tabular-nums">{formatCurrency(saasResult.arr)}</p></div>
              </div>
              <button type="button" onClick={() => copyText('waitlist', waitlistText)} className="min-h-[36px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer">
                <Copy className="w-3.5 h-3.5" />
                <span>{t('gp.copyWaitlist')}</span>
              </button>
            </section>

            <section className="business-glass rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-display font-semibold text-white">{t('gp.affTitle')}</h2>
              <div className="divide-y divide-slate-800/80">
                {growth.affiliates.map((aff: AffiliateRecord) => (
                  <div key={aff.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-white">{aff.name}</p>
                      <p className="text-slate-400">{aff.channel} · {aff.commissionPct}% · {aff.referrals} ref.</p>
                    </div>
                    <button type="button" aria-label={t('common.delete')} onClick={() => onUpdateGrowth((g) => ({ ...g, affiliates: g.affiliates.filter((x) => x.id !== aff.id) }))} className="min-w-[30px] min-h-[30px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newAff.name.trim()) return;
                  onUpdateGrowth((g) => ({
                    ...g,
                    affiliates: [
                      ...g.affiliates,
                      { id: `aff-${Date.now()}`, name: newAff.name.trim(), channel: newAff.channel.trim() || 'Direct', commissionPct: newAff.commissionPct, referrals: 0, status: 'activo' },
                    ],
                  }));
                  setNewAff({ name: '', channel: '', commissionPct: 20 });
                }}
                className="flex flex-wrap gap-2"
              >
                <input value={newAff.name} onChange={(e) => setNewAff({ ...newAff, name: e.target.value })} placeholder={t('gp.affNamePh')} className="flex-1 min-w-[120px] min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2.5 text-xs text-white" />
                <input value={newAff.channel} onChange={(e) => setNewAff({ ...newAff, channel: e.target.value })} placeholder={t('gp.affChannelPh')} className="flex-1 min-w-[100px] min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2.5 text-xs text-white" />
                <button type="submit" className="min-h-[36px] px-3 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-xs font-semibold text-cyan-100 cursor-pointer">{t('common.add')}</button>
              </form>
            </section>
          </div>
        </div>
      )}

      {/* TAB 5: POTENTIAL, 90-DAY GOALS, SKILLS, HABITS, DEEP WORK, JOURNAL, WEEKLY REVIEW, MENTOR */}
      {tab === 'potential' && (
        <div className="space-y-6">
          {/* Goals & 90-day plan */}
          <section className="business-glass rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-display font-semibold text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-300" />
              <span>{t('gp.goalsTitle')}</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {growth.goals.map((goal) => (
                <div key={goal.id} className="rounded-xl bg-slate-950/75 border border-slate-800 p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-medium text-cyan-300">{t(`gp.horizon.${goal.horizon}`)}</span>
                    <button type="button" aria-label={t('common.delete')} onClick={() => onUpdateGrowth((g) => ({ ...g, goals: g.goals.filter((x) => x.id !== goal.id) }))} className="text-slate-500 hover:text-rose-300 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-white">{goal.title}</p>
                  <p className="text-xs text-slate-400">{goal.linkedAction}</p>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-slate-300">
                      <span>{goal.progress}%</span>
                      <span>{goal.unit}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={goal.progress}
                      aria-label={goal.title}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateGrowth((g) => ({
                          ...g,
                          goals: g.goals.map((x) => (x.id === goal.id ? { ...x, progress: val, completed: val === 100 } : x)),
                        }));
                      }}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newGoal.title.trim()) return;
                onUpdateGrowth((g) => ({
                  ...g,
                  goals: [
                    ...g.goals,
                    {
                      id: `goal-${Date.now()}`,
                      title: newGoal.title.trim(),
                      horizon: newGoal.horizon,
                      category: newGoal.category,
                      progress: 0,
                      currentValue: 0,
                      targetValue: newGoal.targetValue,
                      unit: newGoal.unit,
                      linkedAction: newGoal.linkedAction.trim(),
                      completed: false,
                    },
                  ],
                }));
                setNewGoal({ ...newGoal, title: '', linkedAction: '' });
              }}
              className="grid grid-cols-1 md:grid-cols-12 gap-2"
            >
              <input value={newGoal.title} onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })} placeholder={t('gp.goalTitlePh')} className="md:col-span-4 min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white" />
              <input value={newGoal.linkedAction} onChange={(e) => setNewGoal({ ...newGoal, linkedAction: e.target.value })} placeholder={t('gp.goalActionPh')} className="md:col-span-4 min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white" />
              <select value={newGoal.horizon} onChange={(e) => setNewGoal({ ...newGoal, horizon: e.target.value as PersonalGoal['horizon'] })} className="md:col-span-2 min-h-[38px] rounded-xl bg-slate-950 border border-slate-700 px-2 text-xs text-slate-200">
                <option value="semanal">{t('gp.horizon.semanal')}</option>
                <option value="mensual">{t('gp.horizon.mensual')}</option>
                <option value="90_dias">{t('gp.horizon.90_dias')}</option>
              </select>
              <button type="submit" className="md:col-span-2 min-h-[38px] rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-semibold text-emerald-100 cursor-pointer">{t('common.add')}</button>
            </form>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Skills */}
            <section className="business-glass rounded-2xl p-5 space-y-3">
              <h3 className="text-base font-display font-semibold text-white">{t('gp.skillsTitle')}</h3>
              {growth.skills.map((sk) => (
                <div key={sk.id} className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{sk.name}</p>
                    <p className="text-slate-400">{sk.loggedHoursWeek} / {sk.targetHoursWeek}h · {sk.nextPractice}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateGrowth((g) => ({
                        ...g,
                        skills: g.skills.map((x) =>
                          x.id === sk.id ? { ...x, loggedHoursWeek: Math.round((x.loggedHoursWeek + 0.5) * 10) / 10 } : x
                        ),
                      }))
                    }
                    className="min-h-[32px] px-2.5 rounded-lg bg-cyan-500/20 border border-cyan-400/35 font-mono text-cyan-100 shrink-0 cursor-pointer"
                  >
                    +0.5h
                  </button>
                </div>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newSkill.name.trim()) return;
                  onUpdateGrowth((g) => ({
                    ...g,
                    skills: [
                      ...g.skills,
                      { id: `sk-${Date.now()}`, name: newSkill.name.trim(), targetHoursWeek: newSkill.targetHoursWeek, loggedHoursWeek: 0, nextPractice: newSkill.nextPractice.trim() },
                    ],
                  }));
                  setNewSkill({ name: '', targetHoursWeek: 2, nextPractice: '' });
                }}
                className="flex gap-2"
              >
                <input value={newSkill.name} onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })} placeholder={t('gp.skillPh')} className="flex-1 min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2.5 text-xs text-white" />
                <button type="submit" className="min-h-[36px] px-3 rounded-lg bg-white/10 text-xs text-white cursor-pointer">{t('common.add')}</button>
              </form>
            </section>

            {/* Habits & Deep Work */}
            <section className="business-glass rounded-2xl p-5 space-y-4">
              <h3 className="text-base font-display font-semibold text-white">{t('gp.habitsTitle')}</h3>
              <div className="space-y-2">
                {growth.habits.map((hb) => (
                  <label key={hb.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 border border-slate-800 px-3 py-2 text-xs cursor-pointer">
                    <span className="flex items-center gap-2 text-slate-200">
                      <input
                        type="checkbox"
                        checked={hb.doneToday}
                        onChange={(e) =>
                          onUpdateGrowth((g) => ({
                            ...g,
                            habits: g.habits.map((x) =>
                              x.id === hb.id ? { ...x, doneToday: e.target.checked, streak: e.target.checked ? x.streak + 1 : Math.max(0, x.streak - 1) } : x
                            ),
                          }))
                        }
                        className="accent-emerald-400"
                      />
                      <span>{hb.name}</span>
                    </span>
                    <span className="font-mono text-emerald-300 shrink-0">{hb.streak}d</span>
                  </label>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newHabit.trim()) return;
                  onUpdateGrowth((g) => ({
                    ...g,
                    habits: [...g.habits, { id: `hb-${Date.now()}`, name: newHabit.trim(), doneToday: false, streak: 0 }],
                  }));
                  setNewHabit('');
                }}
                className="flex gap-2"
              >
                <input value={newHabit} onChange={(e) => setNewHabit(e.target.value)} placeholder={t('gp.habitPh')} className="flex-1 min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2.5 text-xs text-white" />
                <button type="submit" className="min-h-[36px] px-3 rounded-lg bg-white/10 text-xs text-white cursor-pointer">{t('common.add')}</button>
              </form>

              <div className="pt-3 border-t border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-white">{t('gp.deepWorkTitle')}</p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newDeepWork.topic.trim()) return;
                    onUpdateGrowth((g) => ({
                      ...g,
                      deepWorkLogs: [
                        { id: `dw-${Date.now()}`, topic: newDeepWork.topic.trim(), minutes: newDeepWork.minutes, focusRating: newDeepWork.focusRating, date: new Date().toISOString().slice(0, 10) },
                        ...g.deepWorkLogs,
                      ].slice(0, 20),
                    }));
                    setNewDeepWork({ ...newDeepWork, topic: '' });
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <input value={newDeepWork.topic} onChange={(e) => setNewDeepWork({ ...newDeepWork, topic: e.target.value })} placeholder={t('gp.deepWorkPh')} className="flex-1 min-w-[140px] min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2.5 text-xs text-white" />
                  <select value={newDeepWork.minutes} onChange={(e) => setNewDeepWork({ ...newDeepWork, minutes: Number(e.target.value) })} className="min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2 text-xs text-white">
                    <option value={25}>25 min</option>
                    <option value={50}>50 min</option>
                    <option value={90}>90 min</option>
                  </select>
                  <button type="submit" className="min-h-[36px] px-3 rounded-lg bg-cyan-500/20 border border-cyan-400/35 text-xs text-cyan-100 cursor-pointer">{t('common.save')}</button>
                </form>
                <p className="text-[11px] text-slate-400 font-mono">
                  {t('gp.deepWorkLogged', { count: growth.deepWorkLogs.length, mins: growth.deepWorkLogs.reduce((a, b) => a + b.minutes, 0) })}
                </p>
              </div>
            </section>
          </div>

          {/* Decision journal + Weekly review */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="business-glass rounded-2xl p-5 space-y-3">
              <h3 className="text-base font-display font-semibold text-white">{t('gp.journalTitle')}</h3>
              {growth.decisions.slice(0, 4).map((d) => (
                <div key={d.id} className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 text-xs space-y-1">
                  <p className="font-semibold text-white">{d.decision}</p>
                  <p className="text-slate-400">{d.assumption} → {d.expectedOutcome}</p>
                </div>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newDecision.decision.trim()) return;
                  onUpdateGrowth((g) => ({
                    ...g,
                    decisions: [
                      { id: `dec-${Date.now()}`, date: new Date().toISOString().slice(0, 10), ...newDecision, reviewNote: '' },
                      ...g.decisions,
                    ].slice(0, 30),
                  }));
                  setNewDecision({ decision: '', assumption: '', expectedOutcome: '' });
                }}
                className="space-y-2"
              >
                <input value={newDecision.decision} onChange={(e) => setNewDecision({ ...newDecision, decision: e.target.value })} placeholder={t('gp.decPh')} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2.5 text-xs text-white" />
                <div className="grid grid-cols-2 gap-2">
                  <input value={newDecision.assumption} onChange={(e) => setNewDecision({ ...newDecision, assumption: e.target.value })} placeholder={t('gp.assumpPh')} className="min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2.5 text-xs text-white" />
                  <input value={newDecision.expectedOutcome} onChange={(e) => setNewDecision({ ...newDecision, expectedOutcome: e.target.value })} placeholder={t('gp.outcomePh')} className="min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2.5 text-xs text-white" />
                </div>
                <button type="submit" className="min-h-[36px] px-3 rounded-lg bg-white/10 text-xs text-white cursor-pointer">{t('common.save')}</button>
              </form>
            </section>

            <section className="business-glass rounded-2xl p-5 space-y-3">
              <h3 className="text-base font-display font-semibold text-white">{t('gp.reviewTitle')}</h3>
              <textarea rows={2} value={growth.weeklyReview.wins} onChange={(e) => onUpdateGrowth((g) => ({ ...g, weeklyReview: { ...g.weeklyReview, wins: e.target.value, updatedAt: new Date().toISOString().slice(0, 10) } }))} placeholder={t('gp.winsPh')} className="w-full rounded-lg bg-slate-950 border border-slate-700 p-2.5 text-xs text-white" />
              <textarea rows={2} value={growth.weeklyReview.lessons} onChange={(e) => onUpdateGrowth((g) => ({ ...g, weeklyReview: { ...g.weeklyReview, lessons: e.target.value, updatedAt: new Date().toISOString().slice(0, 10) } }))} placeholder={t('gp.lessonsPh')} className="w-full rounded-lg bg-slate-950 border border-slate-700 p-2.5 text-xs text-white" />
              <input value={growth.weeklyReview.nextStep} onChange={(e) => onUpdateGrowth((g) => ({ ...g, weeklyReview: { ...g.weeklyReview, nextStep: e.target.value, updatedAt: new Date().toISOString().slice(0, 10) } }))} placeholder={t('gp.nextStepPh')} className="w-full min-h-[36px] rounded-lg bg-slate-950 border border-slate-700 px-2.5 text-xs text-white" />
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-white">{t('gp.mentorTitle')}</p>
                <div className="flex flex-wrap gap-2">
                  {[t('gp.mentorP1'), t('gp.mentorP2'), t('gp.mentorP3')].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => onOpenChatWithPrompt(prompt, 'estrategia')}
                      className="text-left text-xs rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/30 px-3 py-2 text-violet-100 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{prompt}</span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
