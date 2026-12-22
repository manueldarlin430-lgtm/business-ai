import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Briefcase,
  Languages,
  LayoutDashboard,
  Menu,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { LanguageSelector } from './components/LanguageSelector';
import { OrbitalCore } from './components/OrbitalCore';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { useWorkspace } from './hooks/useWorkspace';
import { useI18n } from './i18n/I18nContext';

const ActivityDataView = lazy(() =>
  import('./components/ActivityDataView').then((m) => ({ default: m.ActivityDataView }))
);
const AgentsView = lazy(() =>
  import('./components/AgentsView').then((m) => ({ default: m.AgentsView }))
);
const ApprovalsView = lazy(() =>
  import('./components/ApprovalsView').then((m) => ({ default: m.ApprovalsView }))
);
const BusinessesView = lazy(() =>
  import('./components/BusinessesView').then((m) => ({ default: m.BusinessesView }))
);
const ChatView = lazy(() =>
  import('./components/ChatView').then((m) => ({ default: m.ChatView }))
);
const ContentStudioView = lazy(() =>
  import('./components/ContentStudioView').then((m) => ({ default: m.ContentStudioView }))
);
const CrmView = lazy(() =>
  import('./components/CrmView').then((m) => ({ default: m.CrmView }))
);
const DashboardView = lazy(() =>
  import('./components/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const GrowthPotentialView = lazy(() =>
  import('./components/GrowthPotentialView').then((m) => ({ default: m.GrowthPotentialView }))
);
const TranslatorView = lazy(() =>
  import('./components/TranslatorView').then((m) => ({ default: m.TranslatorView }))
);
import {
  type AiHealthInfo,
  probeAiHealth,
  sendBusinessChatCommand,
} from './services/aiService';
import type { AgentId, ContentAsset, SectionId } from './types';

interface NavConfig {
  id: SectionId;
  labelKey: string;
  shortKey: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavConfig[] = [
  { id: 'dashboard', labelKey: 'nav.dashboard', shortKey: 'nav.dashboard.short', icon: LayoutDashboard },
  { id: 'growth', labelKey: 'nav.growth', shortKey: 'nav.growth.short', icon: TrendingUp },
  { id: 'chat', labelKey: 'nav.chat', shortKey: 'nav.chat.short', icon: MessageSquare },
  { id: 'translator', labelKey: 'nav.translator', shortKey: 'nav.translator.short', icon: Languages },
  { id: 'agents', labelKey: 'nav.agents', shortKey: 'nav.agents.short', icon: Bot },
  { id: 'businesses', labelKey: 'nav.businesses', shortKey: 'nav.businesses.short', icon: Briefcase },
  { id: 'content', labelKey: 'nav.content', shortKey: 'nav.content.short', icon: Sparkles },
  { id: 'crm', labelKey: 'nav.crm', shortKey: 'nav.crm.short', icon: Users },
  { id: 'approvals', labelKey: 'nav.approvals', shortKey: 'nav.approvals.short', icon: ShieldCheck },
  { id: 'activity', labelKey: 'nav.activity', shortKey: 'nav.activity.short', icon: Activity },
];

const MOBILE_PRIMARY_TABS: SectionId[] = ['dashboard', 'growth', 'chat', 'crm'];

const INITIAL_AI_HEALTH: AiHealthInfo = {
  ok: true,
  aiConfigured: false,
  status: 'unknown',
  model: 'gemini-3.5-flash-lite',
  latencyMs: null,
  checkedAt: null,
};

export function App() {
  const ws = useWorkspace();
  const { t, locale, timezone } = useI18n();
  const [section, setSection] = useState<SectionId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<AgentId | 'auto'>('auto');
  const [aiHealth, setAiHealth] = useState<AiHealthInfo>(INITIAL_AI_HEALTH);
  const [isProbingAi, setIsProbingAi] = useState(false);
  const [contentPreselect, setContentPreselect] = useState<{
    businessId?: string;
    productId?: string;
  }>({});
  const [translatorPreload, setTranslatorPreload] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);

  const handleProbeAi = async (force = true) => {
    setIsProbingAi(true);
    try {
      const info = await probeAiHealth(force);
      setAiHealth(info);
    } finally {
      setIsProbingAi(false);
    }
  };

  useEffect(() => {
    let active = true;
    setIsProbingAi(true);
    probeAiHealth(true)
      .then((info) => {
        if (active) setAiHealth(info);
      })
      .finally(() => {
        if (active) setIsProbingAi(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (timezone && ws.state.timezone !== timezone) {
      ws.updateTimezone(timezone);
    }
  }, [timezone, ws]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const pendingApprovalsCount = useMemo(
    () => ws.state.approvals.filter((a) => a.status === 'pendiente').length,
    [ws.state.approvals]
  );

  const handleSendChat = async (text: string, preferredAgent?: AgentId) => {
    if (chatAbortRef.current) {
      chatAbortRef.current.abort();
    }
    const controller = new AbortController();
    chatAbortRef.current = controller;
    setIsThinking(true);
    try {
      const result = await sendBusinessChatCommand(
        text,
        ws.state,
        preferredAgent,
        locale,
        controller.signal
      );
      if (result.source === 'gemini') {
        setAiHealth((prev) => ({
          ...prev,
          ok: true,
          aiConfigured: true,
          status: 'live',
          model: result.model || prev.model,
          latencyMs: typeof result.latencyMs === 'number' ? result.latencyMs : prev.latencyMs,
          checkedAt: new Date().toISOString(),
          errorCode: null,
        }));
      } else if (result.fallbackCode && result.fallbackCode !== 'USER_CANCELLED') {
        const mapped =
          result.fallbackCode === 'QUOTA_EXCEEDED'
            ? 'quota'
            : result.fallbackCode === 'AI_NOT_CONFIGURED' || result.fallbackCode === 'INVALID_API_KEY'
              ? 'no_key'
              : result.fallbackCode === 'UPSTREAM_ERROR' || result.fallbackCode === 'TIMEOUT'
                ? 'error'
                : 'local';
        setAiHealth((prev) => ({
          ...prev,
          status: mapped,
          errorCode: result.fallbackCode,
          checkedAt: new Date().toISOString(),
        }));
      }
      if (chatAbortRef.current === controller) {
        ws.appendChatExchange(text, {
          text: result.reply,
          agentId: result.agentId,
          source: result.source,
          fallbackCode: result.fallbackCode,
          fallbackReason: result.fallbackReason,
          autoActions: result.autoActions,
          pendingApprovals: result.pendingApprovals,
        });
        if (result.pendingApprovals.length > 0) {
          showToast(t('app.toast.approvalPending'));
        }
      }
    } finally {
      if (chatAbortRef.current === controller) {
        chatAbortRef.current = null;
        setIsThinking(false);
      }
    }
  };

  const handleCancelChatAndUseLocal = () => {
    if (chatAbortRef.current) {
      chatAbortRef.current.abort();
    }
  };

  const handleQuickCommand = (command: string, agentId?: AgentId) => {
    if (agentId) {
      setSelectedAgent(agentId);
    }
    setSection('chat');
    void handleSendChat(command, agentId);
  };

  const handleOpenContentForProduct = (businessId: string, productId?: string) => {
    setContentPreselect({ businessId, productId });
    setSection('content');
  };

  const handleTranslateText = (text: string) => {
    setTranslatorPreload(text);
    navigateTo('translator');
  };

  const handleRequestPublishApproval = (asset: ContentAsset) => {
    ws.createApprovalRequest({
      title: `${t('apr.cat.publicacion')}: ${asset.title}`,
      agentId: 'contenido',
      category: 'publicacion',
      riskLevel: 'medio',
      estimatedCost: 0,
      summary: asset.title,
      payloadPreview: asset.content.slice(0, 220) + (asset.content.length > 220 ? '...' : ''),
    });
    showToast(t('app.toast.publishRequested'));
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === section) || NAV_ITEMS[0];

  const navigateTo = (id: SectionId) => {
    setSection(id);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#050816] text-slate-100 relative overflow-x-clip">
      {/* Cosmic animated auroras & holographic grid */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="business-aurora-cyan absolute -top-32 -left-24 w-[42rem] h-[42rem] rounded-full bg-cyan-500/20 blur-[130px]" />
        <div className="business-aurora-violet absolute top-1/4 -right-32 w-[46rem] h-[46rem] rounded-full bg-violet-600/20 blur-[140px]" />
        <div className="business-aurora-magenta absolute -bottom-40 left-1/3 w-[38rem] h-[38rem] rounded-full bg-fuchsia-600/18 blur-[135px]" />
        <div className="business-holo-grid absolute inset-0 opacity-75" />
      </div>

      <div className="relative z-10 flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-slate-800/80 bg-[#060a1d]/80 backdrop-blur-xl p-5 justify-between">
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className="flex items-center gap-3 text-left w-full cursor-pointer group"
            >
              <OrbitalCore size="sm" thinking={isThinking} pendingCount={pendingApprovalsCount} />
              <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap">
                {t('app.brand')}
              </span>
            </button>

            <nav aria-label={t('app.navAria')} className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full min-h-[42px] px-3.5 rounded-xl flex items-center justify-between gap-2 text-sm font-medium transition-all duration-150 cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-cyan-500/20 via-violet-500/15 to-transparent text-white border border-cyan-400/35'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-cyan-300' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{t(item.labelKey)}</span>
                    </span>
                    {item.id === 'approvals' && pendingApprovalsCount > 0 && (
                      <span className="text-xs font-mono tabular-nums font-semibold text-fuchsia-300 shrink-0">
                        {pendingApprovalsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-800/80">
            <PWAInstallButton compact showGuideFallback />
            <p className="text-[11px] text-slate-500 leading-snug">
              {t('app.localFootnote')}
            </p>
          </div>
        </aside>

        {/* Main Viewport Column */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-30 h-14 lg:h-16 border-b border-slate-800/80 bg-[#060a1d]/80 backdrop-blur-xl px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => navigateTo('dashboard')}
                className="lg:hidden font-display font-bold text-sm tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('app.brandShort')}
              </button>
              <span className="lg:hidden text-slate-600" aria-hidden="true">/</span>
              <span className="text-sm font-medium text-slate-200 truncate">
                {t(currentNav.labelKey)}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <LanguageSelector compact />
              <div className="hidden md:block">
                <PWAInstallButton compact />
              </div>
              <button
                type="button"
                onClick={() => navigateTo(section === 'chat' ? 'approvals' : 'chat')}
                className="min-h-[38px] px-3 sm:px-3.5 rounded-xl bg-gradient-to-r from-cyan-500 via-violet-500 to-fuchsia-500 text-xs font-semibold text-white hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                {section === 'chat'
                  ? t('app.approvalsCount', { count: pendingApprovalsCount })
                  : t('app.orderBusiness')}
              </button>
            </div>
          </header>

          <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-10">
            <Suspense
              fallback={
                <div className="business-glass rounded-2xl p-8 flex items-center justify-center gap-3 text-sm text-cyan-100/90 min-h-[240px]">
                  <span className="w-4 h-4 rounded-full border-2 border-cyan-400/30 border-t-cyan-300 animate-spin" />
                  <span>{t('app.loadingView')}</span>
                </div>
              }
            >
            {section === 'dashboard' && (
              <DashboardView
                state={ws.state}
                onNavigate={navigateTo}
                onQuickCommand={handleQuickCommand}
                onDecideApproval={(id, d) => {
                  ws.decideApproval(id, d);
                  showToast(
                    d === 'aprobada' ? t('app.toast.approved') : t('app.toast.rejected')
                  );
                }}
              />
            )}

            {section === 'growth' && (
              <GrowthPotentialView
                state={ws.state}
                onUpdateGrowth={ws.updateGrowth}
                onOpenChatWithPrompt={handleQuickCommand}
                onOpenContentStudio={() => navigateTo('content')}
                onNotify={showToast}
              />
            )}

            {section === 'chat' && (
              <ChatView
                state={ws.state}
                isThinking={isThinking}
                aiHealth={aiHealth}
                isProbingAi={isProbingAi}
                onProbeAi={() => void handleProbeAi(true)}
                selectedAgent={selectedAgent}
                onSelectAgent={setSelectedAgent}
                onSendMessage={handleSendChat}
                onCancelAndUseLocal={handleCancelChatAndUseLocal}
                onClearChat={() => {
                  const resetMsg: Record<string, string> = {
                    'es-419': 'Conversación reiniciada. Tus negocios, clientes, agentes y aprobaciones siguen intactos. ¿Qué orden deseas dar a BUSINESS AI?',
                    en: 'Conversation reset. Your businesses, clients, agents, and approvals remain intact. What would you like BUSINESS AI to do?',
                    'pt-BR': 'Conversa reiniciada. Seus negócios, clientes, agentes e aprovações continuam intactos. Qual ordem deseja dar ao BUSINESS AI?',
                    fr: 'Conversation réinitialisée. Vos entreprises, clients, agents et approbations sont intacts. Que souhaitez-vous confier à BUSINESS AI ?',
                  };
                  ws.clearChat(resetMsg[locale] || resetMsg['es-419']);
                }}
                onDecideApproval={(id, d) => {
                  ws.decideApproval(id, d);
                  showToast(
                    d === 'aprobada' ? t('app.toast.approved') : t('app.toast.rejected')
                  );
                }}
                onNavigate={navigateTo}
                onTranslateText={handleTranslateText}
              />
            )}

            {section === 'translator' && (
              <TranslatorView
                initialText={translatorPreload}
                onConsumeInitialText={() => setTranslatorPreload('')}
              />
            )}

            {section === 'agents' && (
              <AgentsView
                agents={ws.state.agents}
                onToggleStatus={ws.toggleAgentStatus}
                onAddTask={ws.addAgentTask}
                onSetTaskStatus={ws.setAgentTaskStatus}
                onRunDiagnostic={(id) => {
                  ws.runAgentDiagnostic(id);
                  showToast(t('app.toast.diagnosticDone'));
                }}
                onOpenChatWithAgent={(id) => {
                  setSelectedAgent(id);
                  navigateTo('chat');
                }}
              />
            )}

            {section === 'businesses' && (
              <BusinessesView
                businesses={ws.state.businesses}
                products={ws.state.products}
                onSaveBusiness={ws.saveBusiness}
                onDeleteBusiness={ws.deleteBusiness}
                onSaveProduct={ws.saveProduct}
                onDeleteProduct={ws.deleteProduct}
                onOpenContentForProduct={handleOpenContentForProduct}
              />
            )}

            {section === 'content' && (
              <ContentStudioView
                businesses={ws.state.businesses}
                products={ws.state.products}
                contentAssets={ws.state.contentAssets}
                preselectedBusinessId={contentPreselect.businessId}
                preselectedProductId={contentPreselect.productId}
                onAddContentAsset={ws.addContentAsset}
                onUpdateContentAsset={ws.updateContentAsset}
                onDeleteContentAsset={ws.deleteContentAsset}
                onRequestPublishApproval={handleRequestPublishApproval}
                onTranslateText={handleTranslateText}
              />
            )}

            {section === 'crm' && (
              <CrmView
                businesses={ws.state.businesses}
                products={ws.state.products}
                clients={ws.state.clients}
                opportunities={ws.state.opportunities}
                sales={ws.state.sales}
                onSaveClient={ws.saveClient}
                onDeleteClient={ws.deleteClient}
                onSaveOpportunity={ws.saveOpportunity}
                onAdvanceOpportunityStage={ws.advanceOpportunityStage}
                onConvertOpportunityToSale={(id) => {
                  ws.convertOpportunityToSale(id);
                  showToast(t('app.toast.convertedSale'));
                }}
                onDeleteOpportunity={ws.deleteOpportunity}
                onSaveSale={ws.saveSale}
                onDeleteSale={ws.deleteSale}
              />
            )}

            {section === 'approvals' && (
              <ApprovalsView
                approvals={ws.state.approvals}
                agents={ws.state.agents}
                policy={ws.state.hybridPolicy}
                onDecide={(id, d, note) => {
                  ws.decideApproval(id, d, note);
                  showToast(
                    d === 'aprobada' ? t('app.toast.approved') : t('app.toast.rejected')
                  );
                }}
                onCreateRequest={ws.createApprovalRequest}
                onUpdatePolicy={ws.updateHybridPolicy}
              />
            )}

            {section === 'activity' && (
              <ActivityDataView
                state={ws.state}
                agents={ws.state.agents}
                onExportJson={ws.exportWorkspaceJson}
                onImportJson={ws.importWorkspaceJson}
                onResetDemo={ws.resetToDemo}
                onClearAll={ws.clearAllData}
              />
            )}
            </Suspense>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label={t('app.mobileNavAria')}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#060a1d]/92 backdrop-blur-xl border-t border-slate-800/90 pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16">
          {MOBILE_PRIMARY_TABS.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = section === id && !mobileMenuOpen;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight">{t(item.shortKey)}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 relative transition-colors cursor-pointer ${
              mobileMenuOpen || !MOBILE_PRIMARY_TABS.includes(section)
                ? 'text-fuchsia-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-medium tracking-tight">
              {t('app.more')}
              {pendingApprovalsCount > 0 ? ` (${pendingApprovalsCount})` : ''}
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile Bottom Sheet */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-[#090f26] border-t border-cyan-400/25 p-5 pb-8 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-700 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-semibold text-white">
                {t('app.moreModules')}
              </h2>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={t('app.closeMenu')}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-white/5 text-slate-300 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.filter((n) => !MOBILE_PRIMARY_TABS.includes(n.id)).map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`min-h-[54px] p-3.5 rounded-2xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-400/45 text-white'
                        : 'bg-slate-900/80 border-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-cyan-300 shrink-0" />
                      <span className="text-xs font-semibold truncate">{t(item.shortKey)}</span>
                    </span>
                    {item.id === 'approvals' && pendingApprovalsCount > 0 && (
                      <span className="text-xs font-mono tabular-nums text-fuchsia-300 font-semibold">
                        {pendingApprovalsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-3">
              <LanguageSelector />
              <PWAInstallButton compact showGuideFallback />
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed top-18 right-4 z-50 max-w-xs rounded-xl bg-[#0d1533]/95 border border-cyan-400/40 px-4 py-3 text-xs font-medium text-cyan-100 shadow-2xl backdrop-blur-md"
        >
          {toast}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}

export default App;
