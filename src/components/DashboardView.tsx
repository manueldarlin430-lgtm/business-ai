import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Check,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AgentId, SectionId, WorkspaceState } from '../types';
import { DeepSpaceScene } from './DeepSpaceScene';

interface DashboardViewProps {
  state: WorkspaceState;
  onNavigate: (section: SectionId) => void;
  onQuickCommand: (command: string, agentId?: AgentId) => void;
  onDecideApproval: (id: string, decision: 'aprobada' | 'rechazada') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onNavigate,
  onQuickCommand,
  onDecideApproval,
}) => {
  const { t, locale, formatCurrency } = useI18n();
  const [quickPrompt, setQuickPrompt] = useState('');
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>('all');

  const monthLabels = useMemo(() => {
    const months = [6, 7, 8, 9, 10, 11];
    return months.map((mIdx) => {
      try {
        return new Intl.DateTimeFormat(locale, { month: 'short' }).format(
          new Date(2025, mIdx, 15)
        );
      } catch {
        return String(mIdx + 1);
      }
    });
  }, [locale]);

  const filteredSales = useMemo(
    () =>
      selectedBusinessId === 'all'
        ? state.sales
        : state.sales.filter((s) => s.businessId === selectedBusinessId),
    [state.sales, selectedBusinessId]
  );

  const filteredOpportunities = useMemo(
    () =>
      selectedBusinessId === 'all'
        ? state.opportunities
        : state.opportunities.filter((o) => o.businessId === selectedBusinessId),
    [state.opportunities, selectedBusinessId]
  );

  const paidRevenue = useMemo(
    () =>
      filteredSales
        .filter((s) => s.status === 'pagada')
        .reduce((acc, s) => acc + s.amount, 0),
    [filteredSales]
  );

  const pendingRevenue = useMemo(
    () =>
      filteredSales
        .filter((s) => s.status === 'pendiente')
        .reduce((acc, s) => acc + s.amount, 0),
    [filteredSales]
  );

  const pipelineValue = useMemo(
    () =>
      filteredOpportunities
        .filter((o) => o.stage !== 'ganada' && o.stage !== 'perdida')
        .reduce((acc, o) => acc + o.value, 0),
    [filteredOpportunities]
  );

  const conversionRate = useMemo(() => {
    if (filteredOpportunities.length === 0) return 0;
    const weighted =
      filteredOpportunities.reduce((acc, o) => acc + o.probability, 0) /
      filteredOpportunities.length;
    return Math.round(weighted);
  }, [filteredOpportunities]);

  const pendingApprovals = useMemo(
    () => state.approvals.filter((a) => a.status === 'pendiente'),
    [state.approvals]
  );

  const revenueSeries = useMemo(() => {
    const months = ['07', '08', '09', '10', '11', '12'];
    return months.map((m, idx) => {
      const actual = filteredSales
        .filter((s) => s.status === 'pagada' && s.date.slice(5, 7) === m)
        .reduce((acc, s) => acc + s.amount, 0);
      const projected = Math.round(actual * 1.18 + (idx + 1) * 320);
      return {
        mes: monthLabels[idx],
        ingresos: actual,
        proyeccion: projected,
      };
    });
  }, [filteredSales, monthLabels]);

  const stageSeries = useMemo(() => {
    const stageKeys = ['nuevo', 'contactado', 'propuesta', 'negociacion', 'ganada'] as const;
    return stageKeys.map((key) => ({
      etapa: t(`crm.stage.${key}`),
      valor: filteredOpportunities
        .filter((o) => o.stage === key)
        .reduce((acc, o) => acc + o.value, 0),
    }));
  }, [filteredOpportunities, t]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickPrompt.trim();
    if (!trimmed) return;
    setQuickPrompt('');
    onQuickCommand(trimmed);
  };

  return (
    <div className="space-y-8">
      {/* Hero Command Deck with Infinite Deep Space Scene */}
      <section className="business-glass rounded-3xl p-6 sm:p-8 lg:py-10 relative overflow-hidden">
        <DeepSpaceScene />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center gap-8">
          <div className="flex-1 min-w-0 space-y-4">
            <div className="text-xs text-cyan-300/90 font-medium flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{t('dash.hybridActive')}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>
                {t('dash.agentsActive', {
                  count: state.agents.filter((a) => a.status === 'activo').length,
                })}
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>
                {t('dash.businessesSynced', { count: state.businesses.length })}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-display font-semibold tracking-tight text-white max-w-2xl">
              {t('dash.welcome', { name: state.ownerName })}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              {t('dash.heroBody')}
            </p>

            <form
              onSubmit={handleQuickSubmit}
              className="flex flex-col sm:flex-row gap-3 pt-1 max-w-2xl"
            >
              <input
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder={t('dash.quickPlaceholder')}
                aria-label={t('dash.quickAria')}
                className="flex-1 min-h-[46px] rounded-xl bg-slate-950/75 border border-slate-700/70 px-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/50 transition-colors"
              />
              <button
                type="submit"
                className="min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-cyan-500 via-violet-500 to-fuchsia-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{t('dash.runOrder')}</span>
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Filter Bar + KPI 4-Column Row */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-display font-semibold text-white">
              {t('dash.metricsTitle')}
            </h2>
            <p className="text-xs text-slate-400">{t('dash.metricsSub')}</p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-800/90 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setSelectedBusinessId('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedBusinessId === 'all'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t('common.all')} ({state.businesses.length})
            </button>
            {state.businesses.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBusinessId(b.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedBusinessId === b.id
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('crm')}
            className="business-card-3d rounded-2xl p-5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <p className="text-xs font-medium text-slate-400">{t('dash.kpiRevenue')}</p>
            <p className="mt-2 text-2xl sm:text-3xl font-mono font-semibold text-white tabular-nums">
              {formatCurrency(paidRevenue)}
            </p>
            <p className="mt-2 text-xs text-cyan-300/90 tabular-nums">
              {pendingRevenue > 0
                ? t('dash.kpiPendingRevenue', { amount: formatCurrency(pendingRevenue) })
                : t('dash.kpiOpsCount', { count: filteredSales.length })}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('crm')}
            className="business-card-3d rounded-2xl p-5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <p className="text-xs font-medium text-slate-400">{t('dash.kpiPipeline')}</p>
            <p className="mt-2 text-2xl sm:text-3xl font-mono font-semibold text-white tabular-nums">
              {formatCurrency(pipelineValue)}
            </p>
            <p className="mt-2 text-xs text-violet-300 tabular-nums">
              {t('dash.kpiOpenOpps', {
                count: filteredOpportunities.filter(
                  (o) => o.stage !== 'ganada' && o.stage !== 'perdida'
                ).length,
              })}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('crm')}
            className="business-card-3d rounded-2xl p-5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <p className="text-xs font-medium text-slate-400">{t('dash.kpiProb')}</p>
            <p className="mt-2 text-2xl sm:text-3xl font-mono font-semibold text-white tabular-nums">
              {conversionRate}%
            </p>
            <p className="mt-2 text-xs text-slate-300 tabular-nums">
              {t('dash.kpiClientsProds', {
                clients: state.clients.length,
                products: state.products.length,
              })}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('approvals')}
            className="business-card-3d rounded-2xl p-5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400"
          >
            <p className="text-xs font-medium text-slate-400">{t('dash.kpiApprovals')}</p>
            <p className="mt-2 text-2xl sm:text-3xl font-mono font-semibold text-white tabular-nums">
              {pendingApprovals.length}
            </p>
            <p className="mt-2 text-xs text-fuchsia-300 tabular-nums">
              {pendingApprovals.length > 0
                ? t('dash.kpiHeldFunds', {
                    amount: formatCurrency(
                      pendingApprovals.reduce((a, b) => a + b.estimatedCost, 0)
                    ),
                  })
                : t('dash.kpiNoHeld')}
            </p>
          </button>
        </div>
      </section>

      {/* Interactive Recharts Section */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 business-glass rounded-2xl p-5 sm:p-6 min-w-0">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="text-base font-display font-semibold text-white">
                {t('dash.chartRevenueTitle')}
              </h3>
              <p className="text-xs text-slate-400">{t('dash.chartRevenueSub')}</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span className="text-cyan-300 font-medium">{t('dash.chartReal')}</span>
              <span aria-hidden="true">·</span>
              <span className="text-violet-300 font-medium">{t('dash.chartProjected')}</span>
            </div>
          </div>

          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={revenueSeries} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="businessAreaCyan" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="businessAreaViolet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="mes" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1126',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [formatCurrency(Number(value ?? 0)), '']}
                />
                <Area
                  type="monotone"
                  dataKey="proyeccion"
                  name={t('dash.chartProjected')}
                  stroke="#a855f7"
                  strokeWidth={2}
                  fill="url(#businessAreaViolet)"
                />
                <Area
                  type="monotone"
                  dataKey="ingresos"
                  name={t('dash.chartReal')}
                  stroke="#22d3ee"
                  strokeWidth={2.5}
                  fill="url(#businessAreaCyan)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-5 business-glass rounded-2xl p-5 sm:p-6 min-w-0">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="text-base font-display font-semibold text-white">
                {t('dash.chartFunnelTitle')}
              </h3>
              <p className="text-xs text-slate-400">{t('dash.chartFunnelSub')}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('crm')}
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t('dash.viewCrm')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={stageSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="businessBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ec4899" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.7} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="etapa" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0b1126',
                    border: '1px solid rgba(236, 72, 153, 0.35)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [formatCurrency(Number(value ?? 0)), '']}
                />
                <Bar dataKey="valor" fill="url(#businessBarGrad)" radius={[8, 8, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Operational Split: Approvals & Specialist Agents */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 business-glass rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
            <div>
              <h3 className="text-base font-display font-semibold text-white">
                {t('dash.quickApprovalsTitle')}
              </h3>
              <p className="text-xs text-slate-400">{t('dash.quickApprovalsSub')}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('dash.viewAll')}
            </button>
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-200">{t('dash.allClearTitle')}</p>
              <p className="text-xs text-slate-400">{t('dash.allClearBody')}</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {pendingApprovals.slice(0, 3).map((item) => (
                <div key={item.id} className="py-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-fuchsia-300 font-medium">
                        {t(`apr.cat.${item.category}`)} ·{' '}
                        {t('dash.riskLabel', {
                          level: item.riskLevel === 'alto' ? t('common.riskHigh') : t('common.riskMedium'),
                        })}
                        {item.estimatedCost > 0 && ` · ${formatCurrency(item.estimatedCost)}`}
                      </p>
                      <h4 className="mt-1 text-sm font-semibold text-white">{item.title}</h4>
                      <p className="mt-1 text-xs text-slate-400 leading-relaxed">{item.summary}</p>
                    </div>
                    <ShieldAlert className="w-4 h-4 text-fuchsia-400 shrink-0 mt-1" />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDecideApproval(item.id, 'aprobada')}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-xs font-semibold text-cyan-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{t('dash.approveExec')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDecideApproval(item.id, 'rechazada')}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-400/40 text-xs font-medium text-slate-300 hover:text-rose-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{t('dash.reject')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 business-glass rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
            <div>
              <h3 className="text-base font-display font-semibold text-white">
                {t('dash.squadTitle')}
              </h3>
              <p className="text-xs text-slate-400">{t('dash.squadSub')}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('agents')}
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('dash.manage')}
            </button>
          </div>

          <div className="divide-y divide-slate-800/70">
            {state.agents.map((agent) => {
              const dept = t(`agent.${agent.id}.dept`);
              return (
                <div
                  key={agent.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {agent.name}{' '}
                      <span className="text-xs font-normal text-slate-400">· {dept}</span>
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {t(`agent.${agent.id}.auto`)} ·{' '}
                      <span className="font-mono tabular-nums text-slate-300">
                        {t('dash.completedCount', { count: agent.completedCount })}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-xs font-medium ${
                        agent.status === 'activo' ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {agent.status === 'activo' ? t('common.active') : t('common.paused')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onQuickCommand(
                          t('dash.consultPrompt', { dept }),
                          agent.id
                        )
                      }
                      className="min-h-[34px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {t('dash.consult')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
