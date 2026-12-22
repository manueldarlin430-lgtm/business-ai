import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Languages,
  Loader2,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type AiHealthInfo, formatLocalizedAiError } from '../services/aiService';
import type { AgentId, SectionId, WorkspaceState } from '../types';
import { inferFallbackCode, normalizeCurrencyDuplicates } from '../utils/security';
import { OrbitalCore } from './OrbitalCore';
import { SafeMarkdown } from './SafeMarkdown';

interface ChatViewProps {
  state: WorkspaceState;
  isThinking: boolean;
  aiHealth: AiHealthInfo;
  isProbingAi: boolean;
  onProbeAi: () => void;
  selectedAgent: AgentId | 'auto';
  onSelectAgent: (agent: AgentId | 'auto') => void;
  onSendMessage: (text: string, preferredAgent?: AgentId) => Promise<void>;
  onCancelAndUseLocal?: () => void;
  onClearChat: () => void;
  onDecideApproval: (id: string, decision: 'aprobada' | 'rechazada') => void;
  onNavigate: (section: SectionId) => void;
  onTranslateText: (text: string) => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  state,
  isThinking,
  aiHealth,
  isProbingAi,
  onProbeAi,
  selectedAgent,
  onSelectAgent,
  onSendMessage,
  onCancelAndUseLocal,
  onClearChat,
  onDecideApproval,
  onNavigate,
  onTranslateText,
}) => {
  const { t, locale, timezone } = useI18n();
  const [input, setInput] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [thinkingSlow, setThinkingSlow] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.chatMessages.length, isThinking]);

  useEffect(() => {
    if (!isThinking) {
      setThinkingSlow(false);
      return;
    }
    const timer = setTimeout(() => setThinkingSlow(true), 10_000);
    return () => clearTimeout(timer);
  }, [isThinking]);

  const quickCommands = useMemo(
    () => [
      { label: t('chat.q1.label'), prompt: t('chat.q1.prompt') },
      { label: t('chat.q2.label'), prompt: t('chat.q2.prompt') },
      { label: t('chat.q3.label'), prompt: t('chat.q3.prompt') },
      { label: t('chat.q4.label'), prompt: t('chat.q4.prompt') },
    ],
    [t]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || isThinking) return;
    setInput('');
    await onSendMessage(text, selectedAgent === 'auto' ? undefined : selectedAgent);
  };

  const agentName = (id?: AgentId | 'business') => {
    if (!id || id === 'business') return t('chat.superagent');
    return state.agents.find((a) => a.id === id)?.name || 'BUSINESS AI';
  };

  const formatTime = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale, {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return '';
    }
  };

  const statusTone =
    aiHealth.status === 'live'
      ? 'text-emerald-300'
      : aiHealth.status === 'quota'
        ? 'text-amber-300'
        : aiHealth.status === 'error'
          ? 'text-rose-300'
          : 'text-slate-300';

  const statusText =
    aiHealth.status === 'live'
      ? t('ai.status.live', { model: aiHealth.model })
      : aiHealth.status === 'quota'
        ? t('ai.status.quota')
        : aiHealth.status === 'error'
          ? t('ai.status.error')
          : aiHealth.status === 'no_key'
            ? t('ai.status.noKey')
            : t('ai.status.local');

  return (
    <div className="flex flex-col h-[calc(100vh-11.5rem)] lg:h-[calc(100vh-7rem)] min-h-[540px] gap-4">
      {/* Header strip */}
      <div className="business-glass rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-4 min-w-0">
          <OrbitalCore size="sm" thinking={isThinking} />
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-display font-semibold text-white truncate">
              {t('chat.title')}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <p className={`text-xs font-medium ${statusTone}`}>
                {statusText}
                {aiHealth.status === 'live' && aiHealth.latencyMs
                  ? ` · ${aiHealth.latencyMs}ms`
                  : ''}
              </p>
              <button
                type="button"
                onClick={onProbeAi}
                disabled={isProbingAi}
                aria-label={t('ai.recheckAria')}
                className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 hover:bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-2.5 h-2.5 ${isProbingAi ? 'animate-spin' : ''}`} />
                <span>{t('ai.recheck')}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="agent-router">
            {t('chat.routerAria')}
          </label>
          <select
            id="agent-router"
            value={selectedAgent}
            onChange={(e) => onSelectAgent(e.target.value as AgentId | 'auto')}
            className="min-h-[40px] rounded-xl bg-slate-950/80 border border-slate-700/80 px-3 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
          >
            <option value="auto">{t('chat.autoRoute')}</option>
            {state.agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({t(`agent.${a.id}.dept`)})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('chat.clearChat')}</span>
          </button>
        </div>
      </div>

      {/* Quick command row */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0">
        {quickCommands.map((cmd) => (
          <button
            key={cmd.label}
            type="button"
            disabled={isThinking}
            onClick={() =>
              onSendMessage(
                cmd.prompt,
                selectedAgent === 'auto' ? undefined : selectedAgent
              )
            }
            className="min-h-[38px] px-3.5 rounded-xl bg-slate-900/80 hover:bg-cyan-500/15 border border-slate-700/80 hover:border-cyan-400/40 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {cmd.label}
          </button>
        ))}
      </div>

      {/* Message stream */}
      <div className="flex-1 overflow-y-auto business-glass rounded-2xl p-4 sm:p-6 space-y-5">
        {state.chatMessages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div className="text-[11px] text-slate-400 mb-1.5 flex items-center gap-2 flex-wrap">
                <span className={isUser ? 'text-cyan-300 font-medium' : 'text-violet-300 font-medium'}>
                  {isUser ? state.ownerName : agentName(msg.agentId)}
                </span>
                {!isUser && msg.source && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{msg.source === 'gemini' ? t('common.sourceGemini') : t('common.sourceLocal')}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatTime(msg.createdAt)}</span>
                {!isUser && (
                  <button
                    type="button"
                    onClick={() => onTranslateText(msg.text)}
                    aria-label={t('common.translate')}
                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-cyan-200 hover:bg-cyan-500/15 cursor-pointer"
                  >
                    <Languages className="w-3 h-3" />
                    <span>{t('common.translate')}</span>
                  </button>
                )}
              </div>

              <div
                className={`max-w-[94%] sm:max-w-[82%] rounded-2xl px-4 py-3.5 text-sm break-words ${
                  isUser
                    ? 'bg-gradient-to-br from-cyan-500/25 via-violet-500/25 to-fuchsia-500/20 border border-cyan-400/35 text-white whitespace-pre-line'
                    : 'bg-slate-900/85 border border-slate-800 text-slate-100'
                }`}
              >
                {isUser ? (
                  msg.text
                ) : (
                  <SafeMarkdown content={normalizeCurrencyDuplicates(msg.text)} />
                )}

                {(() => {
                  if (isUser) return null;
                  const code = inferFallbackCode(msg.fallbackReason, msg.fallbackCode);
                  const note = code
                    ? formatLocalizedAiError(code, locale)
                    : msg.fallbackReason;
                  if (!note) return null;
                  return (
                    <p className="mt-3 pt-2.5 border-t border-slate-800 text-[11px] text-amber-300/90">
                      {t('chat.fallbackNote')} {note}
                    </p>
                  );
                })()}

                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-3.5 pt-3 border-t border-slate-800 space-y-2.5">
                    {msg.actions.map((act, i) => {
                      const approvalObj = act.approvalId
                        ? state.approvals.find((a) => a.id === act.approvalId)
                        : undefined;
                      return (
                        <div
                          key={`${msg.id}-act-${i}`}
                          className="rounded-xl bg-slate-950/75 border border-slate-800/90 p-3 space-y-2"
                        >
                          <div className="flex items-start gap-2.5">
                            {act.kind === 'auto' ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            ) : (
                              <ShieldAlert className="w-4 h-4 text-fuchsia-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-white">
                                {act.kind === 'auto'
                                  ? t('chat.autoDonePrefix')
                                  : t('chat.approvalReqPrefix')}
                                {act.title}
                              </p>
                              <p className="text-xs text-slate-400 mt-0.5">{act.detail}</p>
                            </div>
                          </div>

                          {act.kind === 'approval' && approvalObj && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {approvalObj.status === 'pendiente' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onDecideApproval(approvalObj.id, 'aprobada')}
                                    className="min-h-[34px] px-3 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-xs font-semibold text-cyan-100 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{t('chat.approveNow')}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDecideApproval(approvalObj.id, 'rechazada')}
                                    className="min-h-[34px] px-3 rounded-lg bg-slate-800 hover:bg-rose-500/20 border border-slate-700 text-xs font-medium text-slate-300 hover:text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    <span>{t('dash.reject')}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onNavigate('approvals')}
                                    className="text-xs text-cyan-300 hover:text-cyan-200 ml-1 cursor-pointer"
                                  >
                                    {t('chat.openCenter')}
                                  </button>
                                </>
                              ) : (
                                <span
                                  className={`text-xs font-medium ${
                                    approvalObj.status === 'aprobada'
                                      ? 'text-emerald-300'
                                      : 'text-rose-300'
                                  }`}
                                >
                                  {approvalObj.status === 'aprobada'
                                    ? t('chat.statusApproved')
                                    : t('chat.statusRejected')}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isThinking && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-400/20 bg-slate-950/60 px-3.5 py-2.5 text-xs text-cyan-200">
            <div className="flex items-center gap-2.5">
              <Loader2 className="w-4 h-4 animate-spin text-cyan-400 shrink-0" />
              <span>{thinkingSlow ? t('chat.thinkingSlow') : t('chat.thinking')}</span>
            </div>
            {onCancelAndUseLocal && (
              <button
                type="button"
                onClick={onCancelAndUseLocal}
                className="min-h-[30px] px-3 rounded-lg border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-[11px] font-medium text-amber-100 cursor-pointer shrink-0"
              >
                {t('chat.cancelUseLocal')}
              </button>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="business-glass rounded-2xl p-3 flex items-center gap-3 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isThinking}
          placeholder={t('chat.placeholder')}
          aria-label={t('chat.inputAria')}
          className="flex-1 min-h-[44px] bg-transparent px-3 text-sm text-white placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isThinking || !input.trim()}
          className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-cyan-500 via-violet-500 to-fuchsia-500 text-white text-sm font-semibold inline-flex items-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">{t('chat.send')}</span>
        </button>
      </form>

      {confirmClear && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="business-glass w-full max-w-sm rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-display font-semibold text-white">
              {t('common.confirmDelete')}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">{t('chat.clearConfirm')}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[40px] px-4 rounded-xl bg-white/5 text-xs text-slate-200 cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearChat();
                  setConfirmClear(false);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white cursor-pointer"
              >
                {t('chat.clearChat')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
