import React, { useMemo, useState } from 'react';
import {
  Check,
  Plus,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type {
  AgentId,
  ApprovalCategory,
  ApprovalItem,
  HybridPolicy,
  SpecialistAgent,
} from '../types';

interface ApprovalsViewProps {
  approvals: ApprovalItem[];
  agents: SpecialistAgent[];
  policy: HybridPolicy;
  onDecide: (id: string, decision: 'aprobada' | 'rechazada', note?: string) => void;
  onCreateRequest: (item: Omit<ApprovalItem, 'id' | 'status' | 'createdAt'>) => void;
  onUpdatePolicy: (patch: Partial<HybridPolicy>) => void;
}

export const ApprovalsView: React.FC<ApprovalsViewProps> = ({
  approvals,
  agents,
  policy,
  onDecide,
  onCreateRequest,
  onUpdatePolicy,
}) => {
  const { t, formatCurrency, formatDateTime } = useI18n();
  const [filter, setFilter] = useState<'pendiente' | 'aprobada' | 'rechazada'>('pendiente');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    agentId: 'marketing' as AgentId,
    category: 'presupuesto' as ApprovalCategory,
    riskLevel: 'alto' as 'medio' | 'alto',
    estimatedCost: 120,
    summary: '',
    payloadPreview: '',
  });

  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a.name])), [agents]);

  const visibleItems = useMemo(
    () => approvals.filter((a) => a.status === filter),
    [approvals, filter]
  );

  const pendingCost = useMemo(
    () =>
      approvals
        .filter((a) => a.status === 'pendiente')
        .reduce((acc, a) => acc + a.estimatedCost, 0),
    [approvals]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onCreateRequest({
      title: form.title.trim(),
      agentId: form.agentId,
      category: form.category,
      riskLevel: form.riskLevel,
      estimatedCost: Number(form.estimatedCost) || 0,
      summary: form.summary.trim() || t('apr.fieldSummary'),
      payloadPreview: form.payloadPreview.trim() || t('apr.fieldPreview'),
    });
    setForm({
      title: '',
      agentId: 'marketing',
      category: 'presupuesto',
      riskLevel: 'alto',
      estimatedCost: 120,
      summary: '',
      payloadPreview: '',
    });
    setModalOpen(false);
    setFilter('pendiente');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t('apr.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{t('apr.subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[42px] px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-xs sm:text-sm font-medium text-white inline-flex items-center gap-2 self-start whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4 text-fuchsia-300" />
          <span>{t('apr.newRequest')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-800">
              {(
                [
                  ['pendiente', t('apr.tabPending', { count: approvals.filter((a) => a.status === 'pendiente').length })],
                  ['aprobada', t('apr.tabApproved', { count: approvals.filter((a) => a.status === 'aprobada').length })],
                  ['rechazada', t('apr.tabRejected', { count: approvals.filter((a) => a.status === 'rechazada').length })],
                ] as const
              ).map(([statusKey, label]) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setFilter(statusKey)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    filter === statusKey
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {pendingCost > 0 && (
              <p className="text-xs text-fuchsia-300 font-mono tabular-nums">
                {t('apr.heldBudget', { amount: formatCurrency(pendingCost) })}
              </p>
            )}
          </div>

          {visibleItems.length === 0 ? (
            <div className="business-glass rounded-2xl p-10 text-center space-y-2">
              <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className="text-sm font-medium text-white">
                {t('apr.emptyTitle', {
                  status:
                    filter === 'pendiente'
                      ? t('apr.status.pendiente')
                      : filter === 'aprobada'
                        ? t('apr.status.aprobada')
                        : t('apr.status.rechazada'),
                })}
              </p>
              <p className="text-xs text-slate-400">{t('apr.emptyBody')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleItems.map((item) => (
                <article key={item.id} className="business-glass rounded-2xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-cyan-300 font-medium">
                          {agentMap.get(item.agentId) || item.agentId}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{t('apr.categoryLabel', { cat: t(`apr.cat.${item.category}`) })}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            item.riskLevel === 'alto'
                              ? 'text-fuchsia-300 font-medium'
                              : 'text-amber-300 font-medium'
                          }
                        >
                          {t('dash.riskLabel', {
                            level: item.riskLevel === 'alto' ? t('common.riskHigh') : t('common.riskMedium'),
                          })}
                        </span>
                        {item.estimatedCost > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-white font-semibold">
                              {formatCurrency(item.estimatedCost)}
                            </span>
                          </>
                        )}
                      </p>
                      <h2 className="mt-1.5 text-base sm:text-lg font-display font-semibold text-white">
                        {item.title}
                      </h2>
                    </div>

                    <ShieldAlert
                      className={`w-5 h-5 shrink-0 mt-1 ${
                        item.status === 'pendiente'
                          ? 'text-fuchsia-400'
                          : item.status === 'aprobada'
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                      }`}
                    />
                  </div>

                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {item.summary}
                  </p>

                  <div className="rounded-xl bg-slate-950/70 border border-slate-800/90 p-3.5 text-xs text-slate-300 font-mono leading-relaxed break-words">
                    {item.payloadPreview}
                  </div>

                  {item.status === 'pendiente' ? (
                    <div className="space-y-3 pt-1">
                      <input
                        type="text"
                        value={notesById[item.id] || ''}
                        onChange={(e) =>
                          setNotesById({ ...notesById, [item.id]: e.target.value })
                        }
                        placeholder={t('apr.notePlaceholder')}
                        className="w-full min-h-[38px] rounded-xl bg-slate-950/80 border border-slate-700/80 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                      />
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onDecide(item.id, 'aprobada', notesById[item.id])}
                          className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:brightness-110 transition-all cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          <span>{t('dash.approveExec')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDecide(item.id, 'rechazada', notesById[item.id])}
                          className="min-h-[40px] px-4 rounded-xl bg-slate-800 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-400/40 text-xs font-medium text-slate-200 hover:text-rose-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                          <span>{t('dash.reject')}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-slate-800/80">
                      <span
                        className={
                          item.status === 'aprobada'
                            ? 'text-emerald-300 font-medium'
                            : 'text-rose-300 font-medium'
                        }
                      >
                        {item.status === 'aprobada'
                          ? t('apr.approvedExec')
                          : t('apr.rejectedBlocked')}
                        {item.decisionNote ? ` · "${item.decisionNote}"` : ''}
                      </span>
                      {item.decidedAt && (
                        <span className="font-mono tabular-nums text-slate-500">
                          {formatDateTime(item.decidedAt)}
                        </span>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Hybrid Policy Controls */}
        <aside className="xl:col-span-4 business-glass rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-display font-semibold text-white">
              {t('apr.policyTitle')}
            </h2>
            <p className="text-xs text-slate-400 mt-1">{t('apr.policySub')}</p>
          </div>

          <div className="space-y-4">
            {(
              [
                ['autoExecuteSafeTasks', t('apr.pol.safeTitle'), t('apr.pol.safeDesc')],
                ['requireApprovalForSpend', t('apr.pol.spendTitle'), t('apr.pol.spendDesc')],
                ['requireApprovalForPublishing', t('apr.pol.pubTitle'), t('apr.pol.pubDesc')],
                ['requireApprovalForCampaigns', t('apr.pol.campTitle'), t('apr.pol.campDesc')],
                ['requireApprovalForMassMessages', t('apr.pol.massTitle'), t('apr.pol.massDesc')],
              ] as const
            ).map(([key, title, desc]) => {
              const active = policy[key];
              return (
                <label
                  key={key}
                  className="flex items-start justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">{title}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => onUpdatePolicy({ [key]: e.target.checked })}
                    className="mt-1 h-4 w-4 accent-cyan-400 cursor-pointer shrink-0"
                  />
                </label>
              );
            })}

            <div className="pt-3 border-t border-slate-800/80">
              <label className="block text-xs font-semibold text-white mb-1.5">
                {t('apr.pol.maxSpendLabel')}
              </label>
              <input
                type="number"
                min="0"
                step="10"
                value={policy.maxAutoSpend}
                onChange={(e) =>
                  onUpdatePolicy({ maxAutoSpend: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full min-h-[40px] rounded-xl bg-slate-950/90 border border-slate-700 px-3 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-cyan-400"
              />
              <p className="text-[11px] text-slate-400 mt-1">{t('apr.pol.maxSpendHint')}</p>
            </div>
          </div>
        </aside>
      </div>

      {/* Modal: Manual approval request */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="business-glass w-full max-w-lg rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-display font-semibold text-white">
                {t('apr.modalTitle')}
              </h3>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setModalOpen(false)}
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('apr.fieldTitle')}</label>
                <input required type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t('apr.fieldTitlePh')} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('apr.fieldAgent')}</label>
                  <select value={form.agentId} onChange={(e) => setForm({ ...form, agentId: e.target.value as AgentId })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white">
                    {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('biz.fieldCategory')}</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ApprovalCategory })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white">
                    <option value="presupuesto">{t('apr.cat.presupuesto')}</option>
                    <option value="publicacion">{t('apr.cat.publicacion')}</option>
                    <option value="campana">{t('apr.cat.campana')}</option>
                    <option value="finanzas">{t('apr.cat.finanzas')}</option>
                    <option value="crm">{t('apr.cat.crm')}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('apr.fieldCost')}</label>
                  <input type="number" min="0" value={form.estimatedCost} onChange={(e) => setForm({ ...form, estimatedCost: Number(e.target.value) })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm font-mono text-white" />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('apr.fieldRisk')}</label>
                  <select value={form.riskLevel} onChange={(e) => setForm({ ...form, riskLevel: e.target.value as 'medio' | 'alto' })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white">
                    <option value="medio">{t('common.riskMedium')}</option>
                    <option value="alto">{t('common.riskHigh')}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('apr.fieldSummary')}</label>
                <textarea rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="w-full rounded-xl bg-slate-950 border border-slate-700 p-2.5 text-sm text-white" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('apr.fieldPreview')}</label>
                <textarea rows={2} value={form.payloadPreview} onChange={(e) => setForm({ ...form, payloadPreview: e.target.value })} className="w-full rounded-xl bg-slate-950 border border-slate-700 p-2.5 text-sm text-white" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="min-h-[40px] px-4 rounded-xl bg-white/5 text-xs text-slate-300 cursor-pointer">{t('common.cancel')}</button>
                <button type="submit" className="min-h-[40px] px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-xs font-semibold text-white cursor-pointer">{t('apr.submitBtn')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
