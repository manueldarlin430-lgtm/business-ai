import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { ActivityEntry, SpecialistAgent, WorkspaceState } from '../types';
import type { ImportValidationErrorCode } from '../utils/security';
import { LanguageSelector } from './LanguageSelector';
import { PWAInstallButton } from './PWAInstallButton';

interface ActivityDataViewProps {
  state: WorkspaceState;
  agents: SpecialistAgent[];
  onExportJson: () => void;
  onImportJson: (raw: string) => { ok: true } | { ok: false; code: ImportValidationErrorCode };
  onResetDemo: () => void;
  onClearAll: () => void;
}

export const ActivityDataView: React.FC<ActivityDataViewProps> = ({
  state,
  agents,
  onExportJson,
  onImportJson,
  onResetDemo,
  onClearAll,
}) => {
  const { t, formatDateTime, formatNumber, timezone, setTimezone } = useI18n();
  const [filter, setFilter] = useState<'todas' | ActivityEntry['actionType']>('todas');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState<'demo' | 'empty' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a.name])), [agents]);

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.activities.filter((a) => {
      if (filter !== 'todas' && a.actionType !== filter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) || a.detail.toLowerCase().includes(q)
      );
    });
  }, [state.activities, filter, search]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      setFeedback({ ok: false, text: t('act.importErr.too_large') });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportJson(String(reader.result || ''));
      if (result.ok) {
        setFeedback({ ok: true, text: t('act.importOk') });
      } else {
        setFeedback({ ok: false, text: t(`act.importErr.${result.code}`) });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t('act.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{t('act.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <span className="sr-only sm:not-sr-only">{t('act.timezoneLabel')}</span>
            <select
              aria-label={t('act.timezoneLabel')}
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="min-h-[38px] rounded-xl bg-slate-900/90 border border-slate-700/80 px-2.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
            >
              <option value="America/Santo_Domingo">Santo Domingo (AST)</option>
              <option value="America/New_York">New York (ET)</option>
              <option value="America/Mexico_City">Ciudad de México (CST)</option>
              <option value="America/Bogota">Bogotá (COT)</option>
              <option value="America/Sao_Paulo">São Paulo (BRT)</option>
              <option value="America/Argentina/Buenos_Aires">Buenos Aires (ART)</option>
              <option value="Europe/Madrid">Madrid (CET)</option>
              <option value="Europe/Paris">Paris (CET)</option>
              <option value="UTC">UTC</option>
            </select>
          </label>
          <LanguageSelector />
        </div>
      </div>

      {/* Data Backup & PWA Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 business-glass rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-display font-semibold text-white">
              {t('act.storageTitle')}
            </h2>
            <p className="text-xs text-slate-400 mt-1">{t('act.storageSub')}</p>
          </div>

          <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3.5 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-semibold text-emerald-200">{t('act.privacyTitle')}</p>
              <p className="mt-0.5 text-emerald-100/85 leading-relaxed">{t('act.privacyBody')}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
            <div className="rounded-xl bg-slate-950/65 border border-slate-800/80 p-3">
              <p className="text-slate-400">{t('act.statBiz')}</p>
              <p className="mt-1 text-lg font-mono tabular-nums font-semibold text-white">
                {formatNumber(state.businesses.length)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-950/65 border border-slate-800/80 p-3">
              <p className="text-slate-400">{t('act.statProd')}</p>
              <p className="mt-1 text-lg font-mono tabular-nums font-semibold text-white">
                {formatNumber(state.products.length)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-950/65 border border-slate-800/80 p-3">
              <p className="text-slate-400">{t('act.statCli')}</p>
              <p className="mt-1 text-lg font-mono tabular-nums font-semibold text-white">
                {formatNumber(state.clients.length)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-950/65 border border-slate-800/80 p-3">
              <p className="text-slate-400">{t('act.statAssets')}</p>
              <p className="mt-1 text-lg font-mono tabular-nums font-semibold text-white">
                {formatNumber(state.contentAssets.length)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                onExportJson();
                setFeedback({ ok: true, text: t('act.exportOk') });
              }}
              className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-xs font-semibold text-white inline-flex items-center gap-2 hover:brightness-110 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t('act.exportBtn')}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4 text-cyan-300" />
              <span>{t('act.importBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmReset('demo')}
              className="min-h-[42px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t('act.resetDemoBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmReset('empty')}
              className="min-h-[42px] px-4 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/25 text-xs font-medium text-rose-200 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>{t('act.clearAllBtn')}</span>
            </button>
          </div>

          {feedback && (
            <p
              className={`text-xs rounded-xl p-3 border ${
                feedback.ok
                  ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                  : 'bg-rose-500/10 border-rose-400/30 text-rose-200'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </div>

        <div className="lg:col-span-5 business-glass rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <h2 className="text-base font-display font-semibold text-white">
              {t('act.pwaTitle')}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">{t('act.pwaBody')}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
            <span className="text-xs text-slate-300">{t('act.pwaFree')}</span>
            <PWAInstallButton showGuideFallback />
          </div>
        </div>
      </section>

      {/* Activity Feed */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-800 overflow-x-auto">
            {(
              [
                ['todas', t('act.filterAll')],
                ['automatica', t('act.filterAuto')],
                ['aprobada', t('act.filterApproved')],
                ['rechazada', t('act.filterRejected')],
                ['manual', t('act.filterManual')],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === k
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('act.searchPh')}
              aria-label={t('act.searchPh')}
              className="min-h-[40px] w-full md:w-64 pl-9 pr-3 rounded-xl bg-slate-900/80 border border-slate-700/80 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        <div className="business-glass rounded-2xl divide-y divide-slate-800/70">
          {filteredActivities.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">{t('act.empty')}</div>
          ) : (
            filteredActivities.map((act) => (
              <div
                key={act.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2">
                    <span className="text-cyan-300 font-medium">
                      {act.agentId === 'business'
                        ? t('act.coreName')
                        : agentMap.get(act.agentId) || act.agentId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        act.actionType === 'aprobada'
                          ? 'text-emerald-300'
                          : act.actionType === 'rechazada'
                            ? 'text-rose-300'
                            : act.actionType === 'automatica'
                              ? 'text-violet-300'
                              : 'text-slate-300'
                      }
                    >
                      {t(`act.type.${act.actionType}`)}
                    </span>
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-white">{act.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{act.detail}</p>
                </div>

                <time className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                  {formatDateTime(act.timestamp)}
                </time>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Confirm Reset Modal */}
      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="business-glass w-full max-w-sm rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-display font-semibold text-white">
              {confirmReset === 'demo' ? t('act.confirmDemoTitle') : t('act.confirmEmptyTitle')}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {confirmReset === 'demo' ? t('act.confirmDemoBody') : t('act.confirmEmptyBody')}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmReset(null)}
                className="min-h-[40px] px-4 rounded-xl bg-white/5 text-xs text-slate-200 cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmReset === 'demo') {
                    onResetDemo();
                    setFeedback({ ok: true, text: t('act.demoRestored') });
                  } else {
                    onClearAll();
                    setFeedback({ ok: true, text: t('act.workspaceCleared') });
                  }
                  setConfirmReset(null);
                }}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold text-white cursor-pointer ${
                  confirmReset === 'demo' ? 'bg-cyan-600 hover:bg-cyan-500' : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {t('common.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
