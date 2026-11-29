import { Component, type ErrorInfo, type ReactNode } from 'react';
import { captureError } from '../lib/monitoring';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message ?? 'Erreur inconnue' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    captureError(error, { componentStack: info.componentStack });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="mdwn-screen flex min-h-full items-center justify-center p-6">
          <div className="mdwn-card w-full max-w-xl p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-red-300">Erreur applicative</p>
            <p className="mt-2 text-xl font-black tracking-tight text-white">Une erreur est survenue</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              L’application a rencontré un problème. Rechargez la page ou contactez le support.
            </p>
            {import.meta.env.DEV && (
              <pre className="mt-4 max-h-48 overflow-auto rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-slate-300">
                {this.state.message}
              </pre>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D4AF37] px-6 py-3.5 text-sm font-bold text-[#0A0B0F] transition hover:brightness-110"
            >
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
