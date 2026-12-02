import React from 'react';
import {
  extractErrorMessageText,
  getQuotaExceededMessage,
  isFirestoreQuotaError,
} from '../utils/firestoreErrors';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Unerwarteter Anwendungsfehler.',
    };
  }

  override render() {
    if (this.state.hasError) {
      const langAttr =
        typeof document !== 'undefined' ? document.documentElement.lang : 'de';
      const lang = langAttr === 'pt' || langAttr === 'en' ? langAttr : 'de';
      let friendlyMessage = extractErrorMessageText(this.state.message) || this.state.message;
      if (isFirestoreQuotaError(this.state.message)) {
        friendlyMessage = getQuotaExceededMessage(lang);
      } else {
        try {
          const parsed = JSON.parse(this.state.message);
          if (parsed?.error) {
            friendlyMessage = `${parsed.error} (${parsed.operationType ?? 'operation'} · ${parsed.path ?? ''})`;
          }
        } catch {
          // non-JSON message
        }
      }

      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'pt'
                ? 'Ocorreu um erro'
                : lang === 'en'
                  ? 'An error occurred'
                  : 'Ein Fehler ist aufgetreten'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed break-words">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-emerald-600 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors"
            >
              Anwendung neu laden
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
