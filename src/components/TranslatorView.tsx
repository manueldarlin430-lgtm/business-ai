import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  History,
  Languages,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { translateText } from '../services/aiService';
import {
  type ConcreteTranslatorLang,
  detectLanguage,
  MAX_TRANSLATE_CHARS,
  SPEECH_LOCALE_MAP,
  SUPPORTED_TRANSLATOR_LANGS,
} from '../services/localTranslator';
import type { TranslationEntry, TranslatorLang } from '../types';

const HISTORY_STORAGE_KEY = 'business_translator_history_v1';
const MAX_HISTORY_ITEMS = 40;

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function loadHistory(): TranslationEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is TranslationEntry =>
          Boolean(
            item &&
              typeof item.id === 'string' &&
              typeof item.sourceText === 'string' &&
              typeof item.translatedText === 'string' &&
              typeof item.targetLang === 'string'
          )
      )
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

interface TranslatorViewProps {
  initialText?: string;
  onConsumeInitialText?: () => void;
}

export const TranslatorView: React.FC<TranslatorViewProps> = ({
  initialText,
  onConsumeInitialText,
}) => {
  const { t, locale, formatDateTime } = useI18n();
  const [sourceLang, setSourceLang] = useState<TranslatorLang>('auto');
  const [targetLang, setTargetLang] = useState<ConcreteTranslatorLang>(
    locale.startsWith('en') ? 'es' : 'en'
  );
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [detectedLang, setDetectedLang] = useState<ConcreteTranslatorLang | null>(null);
  const [engineSource, setEngineSource] = useState<'gemini' | 'local' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<TranslationEntry[]>(loadHistory);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [history]);

  useEffect(() => {
    if (initialText && initialText.trim()) {
      setInputText(initialText.slice(0, MAX_TRANSLATE_CHARS));
      setSourceLang('auto');
      setErrorMessage(null);
      setStatusMessage(null);
      onConsumeInitialText?.();
    }
  }, [initialText, onConsumeInitialText]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors
        }
      }
    };
  }, []);

  const examples = useMemo(
    () => [
      {
        label: t('tr.ex1'),
        target: 'en' as ConcreteTranslatorLang,
        text: 'Hola, te comparto nuestra propuesta comercial.\nIncluye plan de marketing y resultados reales desde esta semana.\n¿Agendamos una reunión rápida?',
      },
      {
        label: t('tr.ex2'),
        target: 'pt' as ConcreteTranslatorLang,
        text: 'Buenos días, muchas gracias por tu tiempo.\nQuedo atento a tu respuesta para enviar el seguimiento sin compromiso.',
      },
      {
        label: t('tr.ex3'),
        target: 'fr' as ConcreteTranslatorLang,
        text: '🚀 ¡Oferta especial esta semana!\nAhorra tiempo y logra más ventas con inteligencia artificial.\n✨ Escríbenos hoy mismo.',
      },
      {
        label: t('tr.ex4'),
        target: 'en' as ConcreteTranslatorLang,
        text: 'Prueba segura: <script>alert("xss")</script> & <b>texto plano</b> — precio $150 USD.',
      },
    ],
    [t]
  );

  const langLabel = useCallback(
    (code: TranslatorLang) => {
      if (code === 'auto') return t('tr.autoDetect');
      return t(`tr.lang.${code}`);
    },
    [t]
  );

  const handleTranslate = useCallback(
    async (textOverride?: string, targetOverride?: ConcreteTranslatorLang) => {
      const textToTranslate = textOverride !== undefined ? textOverride : inputText;
      const effectiveTarget = targetOverride || targetLang;

      setErrorMessage(null);
      setStatusMessage(null);

      if (!textToTranslate.trim()) {
        setErrorMessage(t('tr.emptyError'));
        return;
      }
      if (textToTranslate.length > MAX_TRANSLATE_CHARS) {
        setErrorMessage(t('tr.limitError', { max: MAX_TRANSLATE_CHARS }));
        return;
      }

      setIsTranslating(true);
      try {
        const result = await translateText(
          {
            text: textToTranslate,
            sourceLang,
            targetLang: effectiveTarget,
          },
          locale
        );
        setOutputText(result.translatedText);
        setDetectedLang(result.detectedLang);
        setEngineSource(result.source);
        setStatusMessage(
          result.source === 'gemini'
            ? t('tr.geminiNotice')
            : result.fallbackReason || t('tr.localNotice')
        );

        const entry: TranslationEntry = {
          id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sourceText: textToTranslate,
          translatedText: result.translatedText,
          sourceLang,
          detectedLang: result.detectedLang,
          targetLang: effectiveTarget,
          source: result.source,
          createdAt: new Date().toISOString(),
        };
        setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ITEMS));
      } catch {
        setErrorMessage(t('tr.localNotice'));
      } finally {
        setIsTranslating(false);
      }
    },
    [inputText, locale, sourceLang, t, targetLang]
  );

  const handleSwap = () => {
    const resolvedSource: ConcreteTranslatorLang =
      sourceLang === 'auto'
        ? detectedLang || detectLanguage(inputText)
        : sourceLang;
    const prevTarget = targetLang;
    setSourceLang(prevTarget);
    setTargetLang(resolvedSource);
    if (outputText) {
      setInputText(outputText);
      setOutputText(inputText);
    }
    setDetectedLang(null);
    setErrorMessage(null);
  };

  const handleCopy = async (value: string) => {
    if (!value) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else {
        setStatusMessage(t('tr.copyFallback'));
      }
    } catch {
      setStatusMessage(t('tr.copyFallback'));
    }
  };

  const handleSpeak = () => {
    if (!outputText.trim()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setStatusMessage(t('tr.speakUnsupported'));
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(outputText);
      utterance.lang = SPEECH_LOCALE_MAP[targetLang];
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
      setStatusMessage(t('tr.speakUnsupported'));
    }
  };

  const handleToggleDictation = () => {
    if (typeof window === 'undefined') return;
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setStatusMessage(t('tr.dictateUnsupported'));
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang =
        sourceLang === 'auto' ? locale : SPEECH_LOCALE_MAP[sourceLang];
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setInputText((prev) =>
            `${prev ? `${prev} ` : ''}${transcript}`.slice(0, MAX_TRANSLATE_CHARS)
          );
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
        setErrorMessage(t('tr.dictateError'));
      };
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
      setErrorMessage(null);
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setErrorMessage(t('tr.dictateError'));
    }
  };

  const handleClear = () => {
    setInputText('');
    setOutputText('');
    setDetectedLang(null);
    setEngineSource(null);
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const charCount = inputText.length;
  const overLimit = charCount > MAX_TRANSLATE_CHARS;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl flex items-center gap-2.5">
            <Languages className="h-7 w-7 text-cyan-300" />
            {t('tr.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-300 max-w-2xl">{t('tr.subtitle')}</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200 self-start">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>{t('tr.privacyNote')}</span>
        </div>
      </div>

      {/* Controls & Translator Panels */}
      <div className="business-glass rounded-2xl p-4 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] items-end">
          <div>
            <label
              htmlFor="business-tr-source"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              {t('tr.sourceLabel')}
            </label>
            <select
              id="business-tr-source"
              value={sourceLang}
              onChange={(e) => {
                setSourceLang(e.target.value as TranslatorLang);
                setDetectedLang(null);
              }}
              className="w-full rounded-xl border border-white/15 bg-slate-950/75 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
            >
              <option value="auto">{t('tr.autoDetect')}</option>
              {SUPPORTED_TRANSLATOR_LANGS.map((code) => (
                <option key={code} value={code}>
                  {t(`tr.lang.${code}`)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            aria-label={t('tr.swapAria')}
            className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-200 transition hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <div>
            <label
              htmlFor="business-tr-target"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              {t('tr.targetLabel')}
            </label>
            <select
              id="business-tr-target"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value as ConcreteTranslatorLang)}
              className="w-full rounded-xl border border-white/15 bg-slate-950/75 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
            >
              {SUPPORTED_TRANSLATOR_LANGS.map((code) => (
                <option key={code} value={code}>
                  {t(`tr.lang.${code}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Two text panes */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Source Pane */}
          <div className="flex flex-col rounded-xl border border-white/12 bg-slate-950/60 p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
              <span>
                {sourceLang === 'auto' && detectedLang
                  ? t('tr.detected', { lang: langLabel(detectedLang) })
                  : langLabel(sourceLang)}
              </span>
              <span className={overLimit ? 'text-rose-400 font-semibold' : ''}>
                {t('tr.chars', { count: charCount, max: MAX_TRANSLATE_CHARS })}
              </span>
            </div>
            <textarea
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder={t('tr.inputPlaceholder')}
              aria-label={t('tr.sourceLabel')}
              rows={7}
              className="w-full flex-1 resize-y bg-transparent text-sm leading-relaxed text-white placeholder:text-slate-500 focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleDictation}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    isListening
                      ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                      : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  {isListening ? t('tr.dictateStop') : t('tr.dictateStart')}
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('common.clear')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleTranslate()}
                disabled={isTranslating || overLimit}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-500 to-fuchsia-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-cyan-500/20 transition hover:brightness-110 disabled:opacity-50"
              >
                {isTranslating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {isTranslating ? t('tr.translating') : t('tr.translateBtn')}
              </button>
            </div>
          </div>

          {/* Output Pane — strictly plain text */}
          <div className="flex flex-col rounded-xl border border-cyan-400/20 bg-slate-950/75 p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-cyan-200 font-medium">{langLabel(targetLang)}</span>
              {engineSource && (
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                    engineSource === 'gemini'
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/30'
                      : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                  }`}
                >
                  {engineSource === 'gemini' ? t('common.sourceGemini') : t('common.sourceLocal')}
                </span>
              )}
            </div>
            <div
              role="region"
              aria-live="polite"
              aria-label={t('tr.targetLabel')}
              className="min-h-[168px] flex-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-100 select-text"
            >
              {outputText || (
                <span className="text-slate-500">{t('tr.outputPlaceholder')}</span>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => handleCopy(outputText)}
                disabled={!outputText}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? t('common.copied') : t('common.copy')}
              </button>
              <button
                type="button"
                onClick={handleSpeak}
                disabled={!outputText}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-40 ${
                  isSpeaking
                    ? 'border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-200'
                    : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {isSpeaking ? t('tr.speakStop') : t('tr.speak')}
              </button>
            </div>
          </div>
        </div>

        {/* Feedback notices */}
        {errorMessage && (
          <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
            {errorMessage}
          </div>
        )}
        {statusMessage && !errorMessage && (
          <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-100">
            {statusMessage}
          </div>
        )}

        {/* Quick examples */}
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {t('tr.examplesTitle')}
          </p>
          <div className="flex flex-wrap gap-2">
            {examples.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => {
                  setInputText(ex.text);
                  setSourceLang('auto');
                  setTargetLang(ex.target);
                  setErrorMessage(null);
                  void handleTranslate(ex.text, ex.target);
                }}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-slate-200 transition hover:border-cyan-400/40 hover:bg-cyan-500/15 hover:text-white"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* History */}
      <div className="business-glass rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <History className="h-4 w-4 text-fuchsia-300" />
            {t('tr.historyTitle', { count: history.length })}
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearHistory(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('tr.historyClear')}
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-slate-950/40 p-4 text-xs text-slate-400">
            {t('tr.historyEmpty')}
          </p>
        ) : (
          <div className="space-y-2.5">
            {history.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-white/10 bg-slate-950/55 p-3.5 text-xs space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-cyan-200">
                      {langLabel(item.detectedLang)} → {langLabel(item.targetLang)}
                    </span>
                    <span className="text-[11px]">
                      {item.source === 'gemini' ? t('common.sourceGemini') : t('common.sourceLocal')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>{formatDateTime(item.createdAt)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setInputText(item.sourceText);
                        setOutputText(item.translatedText);
                        setSourceLang(item.sourceLang);
                        setTargetLang(item.targetLang as ConcreteTranslatorLang);
                        setDetectedLang(item.detectedLang as ConcreteTranslatorLang);
                        setEngineSource(item.source);
                      }}
                      className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-slate-200 hover:bg-white/10"
                    >
                      {t('tr.reuse')}
                    </button>
                    <button
                      type="button"
                      aria-label={t('common.delete')}
                      onClick={() =>
                        setHistory((prev) => prev.filter((entry) => entry.id !== item.id))
                      }
                      className="rounded border border-rose-400/25 bg-rose-500/10 p-1 text-rose-200 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <p className="whitespace-pre-wrap break-words text-slate-300">{item.sourceText}</p>
                  <p className="whitespace-pre-wrap break-words text-white">{item.translatedText}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirm clear history modal */}
      {confirmClearHistory && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div className="business-glass w-full max-w-md rounded-2xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-white">{t('common.confirmDelete')}</h3>
            <p className="text-sm text-slate-300">{t('tr.historyClearConfirm')}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearHistory(false)}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setHistory([]);
                  setConfirmClearHistory(false);
                }}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400"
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
