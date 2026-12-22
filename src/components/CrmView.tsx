import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type {
  Business,
  Client,
  Opportunity,
  OpportunityStage,
  Product,
  Sale,
} from '../types';

interface CrmViewProps {
  businesses: Business[];
  products: Product[];
  clients: Client[];
  opportunities: Opportunity[];
  sales: Sale[];
  onSaveClient: (client: Omit<Client, 'id' | 'createdAt'> & { id?: string }) => void;
  onDeleteClient: (id: string) => void;
  onSaveOpportunity: (opp: Omit<Opportunity, 'id'> & { id?: string }) => void;
  onAdvanceOpportunityStage: (id: string, stage: OpportunityStage) => void;
  onConvertOpportunityToSale: (id: string) => void;
  onDeleteOpportunity: (id: string) => void;
  onSaveSale: (sale: Omit<Sale, 'id'> & { id?: string }) => void;
  onDeleteSale: (id: string) => void;
}

const STAGE_IDS: OpportunityStage[] = [
  'nuevo',
  'contactado',
  'propuesta',
  'negociacion',
  'ganada',
  'perdida',
];

export const CrmView: React.FC<CrmViewProps> = ({
  businesses,
  products,
  clients,
  opportunities,
  sales,
  onSaveClient,
  onDeleteClient,
  onSaveOpportunity,
  onAdvanceOpportunityStage,
  onConvertOpportunityToSale,
  onDeleteOpportunity,
  onSaveSale,
  onDeleteSale,
}) => {
  const { t, formatCurrency, formatDate } = useI18n();
  const [tab, setTab] = useState<'clientes' | 'oportunidades' | 'ventas' | 'estadisticas'>('clientes');
  const [search, setSearch] = useState('');

  const [clientModal, setClientModal] = useState(false);
  const [editingClientId, setEditingClientId] = useState<string | undefined>();
  const [clientForm, setClientForm] = useState({
    businessId: businesses[0]?.id || '',
    name: '',
    company: '',
    email: '',
    phone: '',
    segment: '',
    status: 'prospecto' as Client['status'],
    totalSpent: 0,
    notes: '',
  });

  const [oppModal, setOppModal] = useState(false);
  const [editingOppId, setEditingOppId] = useState<string | undefined>();
  const [oppForm, setOppForm] = useState({
    businessId: businesses[0]?.id || '',
    clientId: clients[0]?.id || '',
    title: '',
    value: 0,
    probability: 50,
    stage: 'nuevo' as OpportunityStage,
    expectedClose: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const [saleModal, setSaleModal] = useState(false);
  const [editingSaleId, setEditingSaleId] = useState<string | undefined>();
  const [saleForm, setSaleForm] = useState({
    businessId: businesses[0]?.id || '',
    clientId: clients[0]?.id || '',
    productId: '',
    concept: '',
    amount: 0,
    date: new Date().toISOString().slice(0, 10),
    paymentMethod: 'Transferencia' as Sale['paymentMethod'],
    status: 'pagada' as Sale['status'],
  });

  const [confirmDelete, setConfirmDelete] = useState<
    { kind: 'client' | 'opp' | 'sale'; id: string; label: string } | null
  >(null);

  const bizMap = useMemo(() => new Map(businesses.map((b) => [b.id, b.name])), [businesses]);
  const clientMap = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const filteredOpps = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return opportunities;
    return opportunities.filter((o) => o.title.toLowerCase().includes(q));
  }, [opportunities, search]);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sales;
    return sales.filter((s) => s.concept.toLowerCase().includes(q));
  }, [sales, search]);

  const crmStats = useMemo(() => {
    const paidSales = sales.filter((s) => s.status === 'pagada');
    const totalPaid = paidSales.reduce((a, b) => a + b.amount, 0);
    const avgTicket = paidSales.length ? Math.round(totalPaid / paidSales.length) : 0;
    const weightedPipeline = Math.round(
      opportunities
        .filter((o) => o.stage !== 'ganada' && o.stage !== 'perdida')
        .reduce((a, b) => a + b.value * (b.probability / 100), 0)
    );
    const wonCount = opportunities.filter((o) => o.stage === 'ganada').length;
    const winRate = opportunities.length
      ? Math.round((wonCount / opportunities.length) * 100)
      : 0;

    const byBusiness = businesses.map((b) => ({
      negocio: b.name.split(' ')[0],
      ingresos: paidSales
        .filter((s) => s.businessId === b.id)
        .reduce((a, s) => a + s.amount, 0),
    }));

    return { totalPaid, avgTicket, weightedPipeline, winRate, byBusiness };
  }, [sales, opportunities, businesses]);

  const openNewClient = () => {
    setEditingClientId(undefined);
    setClientForm({
      businessId: businesses[0]?.id || '',
      name: '',
      company: '',
      email: '',
      phone: '',
      segment: '',
      status: 'prospecto',
      totalSpent: 0,
      notes: '',
    });
    setClientModal(true);
  };

  const openEditClient = (c: Client) => {
    setEditingClientId(c.id);
    setClientForm({
      businessId: c.businessId,
      name: c.name,
      company: c.company,
      email: c.email,
      phone: c.phone,
      segment: c.segment,
      status: c.status,
      totalSpent: c.totalSpent,
      notes: c.notes,
    });
    setClientModal(true);
  };

  const openNewOpp = () => {
    setEditingOppId(undefined);
    setOppForm({
      businessId: businesses[0]?.id || '',
      clientId: clients[0]?.id || '',
      title: '',
      value: 0,
      probability: 50,
      stage: 'nuevo',
      expectedClose: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setOppModal(true);
  };

  const openEditOpp = (o: Opportunity) => {
    setEditingOppId(o.id);
    setOppForm({
      businessId: o.businessId,
      clientId: o.clientId,
      title: o.title,
      value: o.value,
      probability: o.probability,
      stage: o.stage,
      expectedClose: o.expectedClose,
      notes: o.notes,
    });
    setOppModal(true);
  };

  const openNewSale = () => {
    setEditingSaleId(undefined);
    setSaleForm({
      businessId: businesses[0]?.id || '',
      clientId: clients[0]?.id || '',
      productId: '',
      concept: '',
      amount: 0,
      date: new Date().toISOString().slice(0, 10),
      paymentMethod: 'Transferencia',
      status: 'pagada',
    });
    setSaleModal(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t('crm.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{t('crm.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openNewClient}
            className="min-h-[40px] px-3.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-cyan-300" />
            <span>{t('crm.btnClient')}</span>
          </button>
          <button
            type="button"
            onClick={openNewOpp}
            className="min-h-[40px] px-3.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-violet-300" />
            <span>{t('crm.btnOpp')}</span>
          </button>
          <button
            type="button"
            onClick={openNewSale}
            className="min-h-[40px] px-3.5 rounded-xl bg-gradient-to-r from-cyan-500 via-violet-500 to-fuchsia-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('crm.btnSale')}</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation + search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-800 overflow-x-auto">
          {(
            [
              ['clientes', t('crm.tabClients', { count: clients.length })],
              ['oportunidades', t('crm.tabOpps', { count: opportunities.length })],
              ['ventas', t('crm.tabSales', { count: sales.length })],
              ['estadisticas', t('crm.tabStats')],
            ] as const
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

        {tab !== 'estadisticas' && (
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('crm.filterPh')}
              aria-label={t('crm.filterPh')}
              className="min-h-[40px] w-full md:w-64 pl-9 pr-3 rounded-xl bg-slate-900/80 border border-slate-700/80 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
        )}
      </div>

      {/* Tab: Clientes */}
      {tab === 'clientes' && (
        <div className="business-glass rounded-2xl overflow-hidden">
          {filteredClients.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-white">{t('crm.noClientsTitle')}</p>
              <p className="text-xs text-slate-400">{t('crm.noClientsBody')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-3.5 px-4 font-medium">{t('crm.colClient')}</th>
                    <th className="py-3.5 px-4 font-medium">{t('crm.colContact')}</th>
                    <th className="py-3.5 px-4 font-medium">{t('crm.colStatus')}</th>
                    <th className="py-3.5 px-4 font-medium text-right">{t('crm.colSpent')}</th>
                    <th className="py-3.5 px-4 font-medium text-right">{t('biz.colActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {filteredClients.map((c) => (
                    <tr key={c.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-white">{c.name}</p>
                        <p className="text-xs text-slate-400">
                          {c.company || t('crm.individual')} · {bizMap.get(c.businessId) || t('biz.unassigned')}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-300">
                        <p>{c.email || t('crm.noEmail')}</p>
                        <p className="text-slate-500 font-mono tabular-nums">{c.phone}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium">
                        <span
                          className={
                            c.status === 'vip'
                              ? 'text-fuchsia-300'
                              : c.status === 'activo'
                                ? 'text-emerald-300'
                                : c.status === 'prospecto'
                                  ? 'text-cyan-300'
                                  : 'text-slate-400'
                          }
                        >
                          {t(`crm.clientStatus.${c.status}`)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white font-medium">
                        {formatCurrency(c.totalSpent)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditClient(c)}
                            aria-label={`${t('common.edit')} ${c.name}`}
                            className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({ kind: 'client', id: c.id, label: c.name })
                            }
                            aria-label={`${t('common.delete')} ${c.name}`}
                            className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Oportunidades */}
      {tab === 'oportunidades' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredOpps.length === 0 ? (
            <div className="md:col-span-2 business-glass rounded-2xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-white">{t('crm.noOppsTitle')}</p>
              <p className="text-xs text-slate-400">{t('crm.noOppsBody')}</p>
            </div>
          ) : (
            filteredOpps.map((opp) => {
              const cli = clientMap.get(opp.clientId);
              return (
                <article
                  key={opp.id}
                  className="business-card-3d rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-400">
                          {cli?.name || t('crm.btnClient')} · {bizMap.get(opp.businessId) || t('cnt.business')}
                        </p>
                        <h3 className="mt-1 text-base font-display font-semibold text-white">
                          {opp.title}
                        </h3>
                      </div>
                      <p className="text-lg font-mono font-semibold tabular-nums text-cyan-300 shrink-0">
                        {formatCurrency(opp.value)}
                      </p>
                    </div>

                    <p className="text-xs text-slate-400">{opp.notes || t('crm.noNotes')}</p>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 pt-1">
                      <span className="font-mono tabular-nums text-violet-300">
                        {t('crm.prob', { p: opp.probability })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {t('crm.closeEst', { date: formatDate(opp.expectedClose) })}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
                    <select
                      value={opp.stage}
                      onChange={(e) =>
                        onAdvanceOpportunityStage(opp.id, e.target.value as OpportunityStage)
                      }
                      aria-label={t('crm.fieldStage')}
                      className="min-h-[36px] rounded-lg bg-slate-950/90 border border-slate-700 px-2.5 text-xs text-slate-200"
                    >
                      {STAGE_IDS.map((st) => (
                        <option key={st} value={st}>
                          {t('crm.stagePrefix', { stage: t(`crm.stage.${st}`) })}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1.5">
                      {opp.stage !== 'ganada' && (
                        <button
                          type="button"
                          onClick={() => onConvertOpportunityToSale(opp.id)}
                          className="min-h-[36px] px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-xs font-semibold text-emerald-100 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t('crm.convertSale')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditOpp(opp)}
                        aria-label={t('common.edit')}
                        className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({ kind: 'opp', id: opp.id, label: opp.title })
                        }
                        aria-label={t('common.delete')}
                        className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Tab: Ventas */}
      {tab === 'ventas' && (
        <div className="business-glass rounded-2xl overflow-hidden">
          {filteredSales.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-white">{t('crm.noSalesTitle')}</p>
              <p className="text-xs text-slate-400">{t('crm.noSalesBody')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-3.5 px-4 font-medium">{t('crm.colConcept')}</th>
                    <th className="py-3.5 px-4 font-medium">{t('crm.btnClient')}</th>
                    <th className="py-3.5 px-4 font-medium">{t('crm.colDate')}</th>
                    <th className="py-3.5 px-4 font-medium">{t('crm.colStatus')}</th>
                    <th className="py-3.5 px-4 font-medium text-right">{t('crm.colAmount')}</th>
                    <th className="py-3.5 px-4 font-medium text-right">{t('biz.colActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {filteredSales.map((s) => (
                    <tr key={s.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-white">{s.concept}</p>
                        <p className="text-xs text-slate-400">
                          {bizMap.get(s.businessId) || t('cnt.business')} · {t(`crm.pay.${s.paymentMethod}`)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-300">
                        {clientMap.get(s.clientId)?.name || t('crm.directClient')}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-400">
                        {formatDate(s.date)}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium">
                        <span
                          className={
                            s.status === 'pagada'
                              ? 'text-emerald-300'
                              : s.status === 'pendiente'
                                ? 'text-amber-300'
                                : 'text-rose-300'
                          }
                        >
                          {t(`crm.saleStatus.${s.status}`)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white font-semibold">
                        {formatCurrency(s.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({ kind: 'sale', id: s.id, label: s.concept })
                          }
                          aria-label={`${t('common.delete')} ${s.concept}`}
                          className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Estadísticas */}
      {tab === 'estadisticas' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="business-glass rounded-2xl p-5">
              <p className="text-xs text-slate-400">{t('crm.statPaid')}</p>
              <p className="mt-2 text-2xl font-mono font-semibold tabular-nums text-white">
                {formatCurrency(crmStats.totalPaid)}
              </p>
            </div>
            <div className="business-glass rounded-2xl p-5">
              <p className="text-xs text-slate-400">{t('crm.statTicket')}</p>
              <p className="mt-2 text-2xl font-mono font-semibold tabular-nums text-cyan-300">
                {formatCurrency(crmStats.avgTicket)}
              </p>
            </div>
            <div className="business-glass rounded-2xl p-5">
              <p className="text-xs text-slate-400">{t('crm.statWeighted')}</p>
              <p className="mt-2 text-2xl font-mono font-semibold tabular-nums text-violet-300">
                {formatCurrency(crmStats.weightedPipeline)}
              </p>
            </div>
            <div className="business-glass rounded-2xl p-5">
              <p className="text-xs text-slate-400">{t('crm.statWinRate')}</p>
              <p className="mt-2 text-2xl font-mono font-semibold tabular-nums text-emerald-300">
                {crmStats.winRate}%
              </p>
            </div>
          </div>

          <div className="business-glass rounded-2xl p-6 min-w-0">
            <h3 className="text-base font-display font-semibold text-white mb-4">
              {t('crm.chartByBiz')}
            </h3>
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={crmStats.byBusiness}>
                  <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="negocio" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1126',
                      border: '1px solid rgba(56, 189, 248, 0.35)',
                      borderRadius: '12px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    formatter={(v) => [formatCurrency(Number(v ?? 0)), '']}
                  />
                  <Bar dataKey="ingresos" fill="#22d3ee" radius={[8, 8, 0, 0]} maxBarSize={52} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Client */}
      {clientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="business-glass w-full max-w-lg rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-display font-semibold text-white">
                {editingClientId ? t('crm.modalEditClient') : t('crm.modalNewClient')}
              </h3>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setClientModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!clientForm.name.trim()) return;
                onSaveClient({ ...clientForm, id: editingClientId });
                setClientModal(false);
              }}
              className="mt-4 space-y-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldClientName')}</label>
                  <input required type="text" value={clientForm.name} onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white" />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldCompany')}</label>
                  <input type="text" value={clientForm.company} onChange={(e) => setClientForm({ ...clientForm, company: e.target.value })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldEmail')}</label>
                  <input type="email" value={clientForm.email} onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white" />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldPhone')}</label>
                  <input type="text" value={clientForm.phone} onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('cnt.business')}</label>
                  <select value={clientForm.businessId} onChange={(e) => setClientForm({ ...clientForm, businessId: e.target.value })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white">
                    {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.colStatus')}</label>
                  <select value={clientForm.status} onChange={(e) => setClientForm({ ...clientForm, status: e.target.value as Client['status'] })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white">
                    <option value="prospecto">{t('crm.clientStatus.prospecto')}</option>
                    <option value="activo">{t('crm.clientStatus.activo')}</option>
                    <option value="vip">{t('crm.clientStatus.vip')}</option>
                    <option value="inactivo">{t('crm.clientStatus.inactivo')}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldNotes')}</label>
                <textarea rows={2} value={clientForm.notes} onChange={(e) => setClientForm({ ...clientForm, notes: e.target.value })} className="w-full rounded-xl bg-slate-950 border border-slate-700 p-2.5 text-sm text-white" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setClientModal(false)} className="min-h-[40px] px-4 rounded-xl bg-white/5 text-xs text-slate-300 cursor-pointer">{t('common.cancel')}</button>
                <button type="submit" className="min-h-[40px] px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-xs font-semibold text-white cursor-pointer">{t('common.save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Opportunity */}
      {oppModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="business-glass w-full max-w-lg rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-display font-semibold text-white">
                {editingOppId ? t('crm.modalEditOpp') : t('crm.modalNewOpp')}
              </h3>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setOppModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!oppForm.title.trim()) return;
                onSaveOpportunity({ ...oppForm, id: editingOppId });
                setOppModal(false);
              }}
              className="mt-4 space-y-3.5"
            >
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldOppTitle')}</label>
                <input required type="text" value={oppForm.title} onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('cnt.business')}</label>
                  <select value={oppForm.businessId} onChange={(e) => setOppForm({ ...oppForm, businessId: e.target.value })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white">
                    {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.btnClient')}</label>
                  <select value={oppForm.clientId} onChange={(e) => setOppForm({ ...oppForm, clientId: e.target.value })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white">
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldValue')}</label>
                  <input type="number" min="0" value={oppForm.value} onChange={(e) => setOppForm({ ...oppForm, value: Number(e.target.value) })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm font-mono text-white" />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldProb')}</label>
                  <input type="number" min="0" max="100" value={oppForm.probability} onChange={(e) => setOppForm({ ...oppForm, probability: Number(e.target.value) })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm font-mono text-white" />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldStage')}</label>
                  <select value={oppForm.stage} onChange={(e) => setOppForm({ ...oppForm, stage: e.target.value as OpportunityStage })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-2 text-sm text-white">
                    {STAGE_IDS.map((st) => <option key={st} value={st}>{t(`crm.stage.${st}`)}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldNotes')}</label>
                <textarea rows={2} value={oppForm.notes} onChange={(e) => setOppForm({ ...oppForm, notes: e.target.value })} className="w-full rounded-xl bg-slate-950 border border-slate-700 p-2.5 text-sm text-white" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setOppModal(false)} className="min-h-[40px] px-4 rounded-xl bg-white/5 text-xs text-slate-300 cursor-pointer">{t('common.cancel')}</button>
                <button type="submit" className="min-h-[40px] px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-xs font-semibold text-white cursor-pointer">{t('common.save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Sale */}
      {saleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="business-glass w-full max-w-lg rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-display font-semibold text-white">
                {editingSaleId ? t('crm.modalEditSale') : t('crm.modalNewSale')}
              </h3>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setSaleModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!saleForm.concept.trim()) return;
                onSaveSale({ ...saleForm, id: editingSaleId });
                setSaleModal(false);
              }}
              className="mt-4 space-y-3.5"
            >
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldConcept')}</label>
                <input required type="text" value={saleForm.concept} onChange={(e) => setSaleForm({ ...saleForm, concept: e.target.value })} placeholder={t('crm.fieldConceptPh')} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('cnt.business')}</label>
                  <select value={saleForm.businessId} onChange={(e) => setSaleForm({ ...saleForm, businessId: e.target.value })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white">
                    {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.btnClient')}</label>
                  <select value={saleForm.clientId} onChange={(e) => setSaleForm({ ...saleForm, clientId: e.target.value })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white">
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldAutofill')}</label>
                <select
                  value={saleForm.productId}
                  onChange={(e) => {
                    const p = products.find((item) => item.id === e.target.value);
                    setSaleForm({
                      ...saleForm,
                      productId: e.target.value,
                      concept: p ? p.name : saleForm.concept,
                      amount: p ? p.price : saleForm.amount,
                    });
                  }}
                  className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                >
                  <option value="">{t('crm.selectProduct')}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatCurrency(p.price)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.colAmount')}</label>
                  <input type="number" min="0" step="0.01" value={saleForm.amount} onChange={(e) => setSaleForm({ ...saleForm, amount: Number(e.target.value) })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm font-mono text-white" />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.fieldMethod')}</label>
                  <select value={saleForm.paymentMethod} onChange={(e) => setSaleForm({ ...saleForm, paymentMethod: e.target.value as Sale['paymentMethod'] })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-2 text-sm text-white">
                    <option value="Transferencia">{t('crm.pay.Transferencia')}</option>
                    <option value="Tarjeta">{t('crm.pay.Tarjeta')}</option>
                    <option value="PayPal">{t('crm.pay.PayPal')}</option>
                    <option value="Efectivo">{t('crm.pay.Efectivo')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('crm.colStatus')}</label>
                  <select value={saleForm.status} onChange={(e) => setSaleForm({ ...saleForm, status: e.target.value as Sale['status'] })} className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 px-2 text-sm text-white">
                    <option value="pagada">{t('crm.saleStatus.pagada')}</option>
                    <option value="pendiente">{t('crm.saleStatus.pendiente')}</option>
                    <option value="reembolsada">{t('crm.saleStatus.reembolsada')}</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSaleModal(false)} className="min-h-[40px] px-4 rounded-xl bg-white/5 text-xs text-slate-300 cursor-pointer">{t('common.cancel')}</button>
                <button type="submit" className="min-h-[40px] px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-xs font-semibold text-white cursor-pointer">{t('crm.btnSale')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="business-glass w-full max-w-sm rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-display font-semibold text-white">
              {t('common.confirmDelete')}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {confirmDelete.kind === 'client'
                ? t('crm.delClientConfirm', { name: confirmDelete.label })
                : confirmDelete.kind === 'opp'
                  ? t('crm.delOppConfirm', { title: confirmDelete.label })
                  : t('crm.delSaleConfirm', { concept: confirmDelete.label })}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[40px] px-4 rounded-xl bg-white/5 text-xs text-slate-200 cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmDelete.kind === 'client') onDeleteClient(confirmDelete.id);
                  else if (confirmDelete.kind === 'opp') onDeleteOpportunity(confirmDelete.id);
                  else onDeleteSale(confirmDelete.id);
                  setConfirmDelete(null);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white cursor-pointer"
              >
                {t('common.delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
