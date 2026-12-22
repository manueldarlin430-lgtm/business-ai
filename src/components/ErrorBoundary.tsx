import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

interface RecoveryCopy {
  title: string;
  subtitle: string;
  retry: string;
  reload: string;
  resetCache: string;
  detailLabel: string;
}

function getRecoveryCopy(): RecoveryCopy {
  let lang = 'es-419';
  try {
    lang = window.localStorage.getItem('business_locale_v1') || 'es-419';
  } catch {
    lang = 'es-419';
  }

  if (lang.startsWith('en')) {
    return {
      title: 'BUSINESS AI could not display this screen',
      subtitle:
        'An unexpected error was caught safely. Your business data saved in this browser remains intact.',
      retry: 'Try again',
      reload: 'Reload page',
      resetCache: 'Clear interface cache',
      detailLabel: 'Technical reference',
    };
  }
  if (lang.startsWith('pt')) {
    return {
      title: 'O BUSINESS AI não conseguiu exibir esta tela',
      subtitle:
        'Um erro inesperado foi capturado com segurança. Seus dados comerciais salvos neste navegador permanecem intactos.',
      retry: 'Tentar novamente',
      reload: 'Recarregar página',
      resetCache: 'Limpar cache da interface',
      detailLabel: 'Referência técnica',
    };
  }
  if (lang.startsWith('fr')) {
    return {
      title: 'BUSINESS AI n’a pas pu afficher cet écran',
      subtitle:
        'Une erreur inattendue a été interceptée en toute sécurité. Vos données enregistrées dans ce navigateur restent intactes.',
      retry: 'Réessayer',
      reload: 'Recharger la page',
      resetCache: 'Vider le cache d’interface',
      detailLabel: 'Référence technique',
    };
  }
  return {
    title: 'BUSINESS AI no pudo mostrar esta pantalla',
    subtitle:
      'Capturamos un error inesperado de forma segura. Tus datos de negocio guardados en este navegador siguen intactos.',
    retry: 'Reintentar',
    reload: 'Recargar página',
    resetCache: 'Limpiar caché de interfaz',
    detailLabel: 'Referencia técnica',
  };
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const safeMsg = (error?.message || 'Error inesperado').slice(0, 180);
    return { hasError: true, errorMessage: safeMsg };
  }

  componentDidCatch(error: Error): void {
    // Log only sanitized message in dev without leaking secrets or workspace contents
    if (import.meta.env.DEV) {
      console.error('[BUSINESS AI ErrorBoundary]', error?.name, error?.message);
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleReload = () => {
    window.location.reload();
  };

  private handleClearCache = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Best-effort cleanup
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const copy = getRecoveryCopy();

    return (
      <div className="min-h-screen bg-[#050816] text-slate-100 flex items-center justify-center p-4">
        <div className="business-glass w-full max-w-lg rounded-3xl p-6 sm:p-8 space-y-5 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
            <AlertTriangle className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-display font-semibold text-white">
              {copy.title}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">{copy.subtitle}</p>
          </div>

          {this.state.errorMessage && (
            <div className="rounded-xl bg-slate-950/75 border border-slate-800 px-4 py-3 text-left">
              <p className="text-[11px] font-medium text-slate-400 mb-1">
                {copy.detailLabel}
              </p>
              <p className="text-xs font-mono text-amber-200/90 break-words">
                {this.state.errorMessage}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-cyan-500 via-violet-500 to-fuchsia-500 text-sm font-semibold text-white inline-flex items-center gap-2 hover:brightness-110 transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{copy.retry}</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{copy.reload}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={this.handleClearCache}
            className="text-xs text-slate-400 hover:text-cyan-300 underline underline-offset-4 transition-colors cursor-pointer"
          >
            {copy.resetCache}
          </button>
        </div>
      </div>
    );
  }
}
