import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Languages,
  Loader2,
  Pencil,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { generateBusinessContent } from '../services/aiService';
import type { Business, ContentAsset, ContentType, Product } from '../types';

interface ContentStudioViewProps {
  businesses: Business[];
  products: Product[];
  contentAssets: ContentAsset[];
  preselectedBusinessId?: string;
  preselectedProductId?: string;
  onAddContentAsset: (asset: Omit<ContentAsset, 'id' | 'createdAt'>) => string;
  onUpdateContentAsset: (id: string, title: string, content: string) => void;
  onDeleteContentAsset: (id: string) => void;
  onRequestPublishApproval: (asset: ContentAsset) => void;
  onTranslateText: (text: string) => void;
}

const CONTENT_TYPE_IDS: ContentType[] = [
  'nombres',
  'propuesta_valor',
  'descripcion',
  'anuncios',
  'guiones',
  'calendario',
];

const TONE_KEYS = [
  'Profesional',
  'Disruptivo',
  'Cercano',
  'Lujo minimalista',
  'Directo y urgente',
];

export const ContentStudioView: React.FC<ContentStudioViewProps> = ({
  businesses,
  products,
  contentAssets,
  preselectedBusinessId,
  preselectedProductId,
  onAddContentAsset,
  onUpdateContentAsset,
  onDeleteContentAsset,
  onRequestPublishApproval,
  onTranslateText,
}) => {
  const { t, locale, formatCurrency, formatDateTime } = useI18n();
  const [businessId, setBusinessId] = useState(
    preselectedBusinessId || businesses[0]?.id || ''
  );
  const [productId, setProductId] = useState(preselectedProductId || '');
  const [type, setType] = useState<ContentType>('anuncios');
  const [tone, setTone] = useState('Profesional');
  const [customNotes, setCustomNotes] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [filterType, setFilterType] = useState<ContentType | 'all'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedBusinessId) setBusinessId(preselectedBusinessId);
    if (preselectedProductId) setProductId(preselectedProductId);
  }, [preselectedBusinessId, preselectedProductId]);

  const bizProducts = useMemo(
    () => products.filter((p) => p.businessId === businessId),
    [products, businessId]
  );

  const selectedBusiness = businesses.find((b) => b.id === businessId);
  const selectedProduct = bizProducts.find((p) => p.id === productId);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGenerating) return;
    setIsGenerating(true);
    setNotice(null);

    try {
      const result = await generateBusinessContent({
        type,
        businessName: selectedBusiness?.name || t('cnt.genericBiz'),
        productName: selectedProduct?.name || selectedBusiness?.name || t('cnt.wholeBiz'),
        audience: selectedBusiness?.audience || '',
        valueHint:
          selectedProduct?.description ||
          selectedBusiness?.valueProposition ||
          '',
        tone: t(`cnt.tone.${tone}`),
        extraNotes: customNotes,
        price: selectedProduct?.price,
        locale,
      });

      onAddContentAsset({
        businessId: selectedBusiness?.id || '',
        productId: selectedProduct?.id,
        type,
        title: result.title,
        tone,
        content: result.content,
        highlights: result.highlights,
        source: result.source,
      });

      setNotice(
        result.source === 'gemini'
          ? t('cnt.noticeGemini')
          : result.fallbackReason || t('common.sourceLocal')
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async (asset: ContentAsset) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(`${asset.title}\n\n${asset.content}`);
        setCopiedId(asset.id);
        setTimeout(() => setCopiedId(null), 1800);
      } else {
        setNotice(t('tr.copyFallback'));
      }
    } catch {
      setNotice(t('tr.copyFallback'));
    }
  };

  const startEdit = (asset: ContentAsset) => {
    setEditingId(asset.id);
    setEditTitle(asset.title);
    setEditBody(asset.content);
  };

  const saveEdit = () => {
    if (!editingId) return;
    onUpdateContentAsset(editingId, editTitle, editBody);
    setEditingId(null);
  };

  const visibleAssets = useMemo(
    () =>
      filterType === 'all'
        ? contentAssets
        : contentAssets.filter((c) => c.type === filterType),
    [contentAssets, filterType]
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-display font-semibold text-white">
          {t('cnt.title')}
        </h1>
        <p className="mt-1 text-sm text-slate-400">{t('cnt.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleGenerate}
          className="xl:col-span-5 business-glass rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div>
            <h2 className="text-base font-display font-semibold text-white">
              {t('cnt.configTitle')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{t('cnt.configSub')}</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {CONTENT_TYPE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setType(id)}
                className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                  type === id
                    ? 'bg-cyan-500/18 border-cyan-400/50 text-white'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <p className="text-xs font-semibold leading-snug">{t(`cnt.type.${id}`)}</p>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-tight">
                  {t(`cnt.type.${id}.hint`)}
                </p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('cnt.business')}
              </label>
              <select
                value={businessId}
                onChange={(e) => {
                  setBusinessId(e.target.value);
                  setProductId('');
                }}
                className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3 text-xs text-white focus:outline-none focus:border-cyan-400"
              >
                {businesses.length === 0 && <option value="">{t('cnt.genericBiz')}</option>}
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('cnt.product')}
              </label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3 text-xs text-white focus:outline-none focus:border-cyan-400"
              >
                <option value="">{t('cnt.wholeBiz')}</option>
                {bizProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatCurrency(p.price)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('cnt.toneLabel')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {TONE_KEYS.map((toneKey) => (
                <button
                  key={toneKey}
                  type="button"
                  onClick={() => setTone(toneKey)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    tone === toneKey
                      ? 'bg-violet-500/25 border-violet-400/50 text-violet-100'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {t(`cnt.tone.${toneKey}`)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('cnt.notes')}
            </label>
            <textarea
              rows={3}
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder={t('cnt.notesPh')}
              className="w-full rounded-xl bg-slate-950/85 border border-slate-700 p-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <button
            type="submit"
            disabled={isGenerating}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-cyan-500 via-violet-500 to-fuchsia-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('cnt.generating')}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{t('cnt.generateBtn')}</span>
              </>
            )}
          </button>

          {notice && (
            <p className="text-xs text-cyan-200 bg-cyan-500/10 border border-cyan-400/25 rounded-xl p-3">
              {notice}
            </p>
          )}
        </form>

        {/* Saved Library */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-display font-semibold text-white">
              {t('cnt.libraryTitle', { count: visibleAssets.length })}
            </h2>

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as ContentType | 'all')}
              aria-label={t('cnt.allFormats')}
              className="min-h-[38px] rounded-xl bg-slate-900/80 border border-slate-700/80 px-3 text-xs text-slate-200"
            >
              <option value="all">{t('cnt.allFormats')}</option>
              {CONTENT_TYPE_IDS.map((id) => (
                <option key={id} value={id}>
                  {t(`cnt.type.${id}`)}
                </option>
              ))}
            </select>
          </div>

          {visibleAssets.length === 0 ? (
            <div className="business-glass rounded-2xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-200">{t('cnt.emptyTitle')}</p>
              <p className="text-xs text-slate-400">{t('cnt.emptyBody')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleAssets.map((asset) => {
                const isEditing = editingId === asset.id;
                const localizedTone = TONE_KEYS.includes(asset.tone)
                  ? t(`cnt.tone.${asset.tone}`)
                  : asset.tone;
                return (
                  <article key={asset.id} className="business-glass rounded-2xl p-5 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-400">
                          <span className="text-cyan-300 font-medium">
                            {t(`cnt.type.${asset.type}`)}
                          </span>
                          {' · '}
                          <span>{t('cnt.toneTag', { tone: localizedTone })}</span>
                          {' · '}
                          <span>
                            {asset.source === 'gemini'
                              ? t('common.sourceGemini')
                              : t('common.sourceLocal')}
                          </span>
                        </p>
                        {isEditing ? (
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="mt-1.5 w-full min-h-[38px] rounded-lg bg-slate-950 border border-cyan-400/50 px-3 text-sm font-semibold text-white"
                          />
                        ) : (
                          <h3 className="mt-1 text-base font-display font-semibold text-white">
                            {asset.title}
                          </h3>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onTranslateText(`${asset.title}\n\n${asset.content}`)}
                          aria-label={t('common.translate')}
                          className="min-h-[34px] px-2.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/30 text-xs text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Languages className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{t('common.translate')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(asset)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === asset.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span>{t('common.copied')}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>{t('common.copy')}</span>
                            </>
                          )}
                        </button>
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => startEdit(asset)}
                            aria-label={t('common.edit')}
                            className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(asset.id)}
                          aria-label={t('common.delete')}
                          className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2.5">
                        <textarea
                          rows={8}
                          value={editBody}
                          onChange={(e) => setEditBody(e.target.value)}
                          className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs text-slate-100 leading-relaxed focus:outline-none focus:border-cyan-400"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[36px] px-3 rounded-lg bg-white/5 text-xs text-slate-300 cursor-pointer"
                          >
                            {t('common.cancel')}
                          </button>
                          <button
                            type="button"
                            onClick={saveEdit}
                            className="min-h-[36px] px-4 rounded-lg bg-cyan-500/25 border border-cyan-400/40 text-xs font-semibold text-cyan-100 cursor-pointer"
                          >
                            {t('cnt.saveEdit')}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-slate-950/65 border border-slate-800/80 p-4 text-xs sm:text-sm text-slate-200 whitespace-pre-line leading-relaxed">
                        {asset.content}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-mono tabular-nums text-slate-500">
                        {formatDateTime(asset.createdAt)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRequestPublishApproval(asset)}
                        className="min-h-[36px] px-3.5 rounded-xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/35 text-xs font-semibold text-fuchsia-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{t('cnt.requestPublish')}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="business-glass w-full max-w-sm rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-display font-semibold text-white">
              {t('common.confirmDelete')}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">{t('cnt.delConfirm')}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="min-h-[40px] px-4 rounded-xl bg-white/5 text-xs text-slate-200 cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteContentAsset(confirmDeleteId);
                  setConfirmDeleteId(null);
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
