import { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    const raw = error?.message || 'Несподівана помилка інтерфейсу.';
    let readable = raw;
    if (
      /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
        raw
      )
    ) {
      readable =
        'Сайт щойно оновився, і браузер звернувся до старої версії модуля. Натисніть «Оновити сторінку», щоб завантажити актуальну версію.';
    } else {
      try {
        const parsed = JSON.parse(raw) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed && parsed.error) {
          if (parsed.error.toLowerCase().includes('insufficient permissions')) {
            readable = `Недостатньо прав доступу для операції (${parsed.operationType || 'read'} ${parsed.path || ''}). Переконайтесь, що ви увійшли під правильним акаунтом.`;
          } else {
            readable = parsed.error;
          }
        }
      } catch {
        // plain error message
      }
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-8 space-y-4">
            <h1 className="text-xl font-semibold tracking-tight">Виникла помилка</h1>
            <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
              {this.state.message}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Оновити сторінку
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.history.replaceState({}, '', '/');
                  } catch {
                    // ignore history errors
                  }
                  this.setState({ hasError: false, message: '' });
                }}
                className="min-btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium cursor-pointer"
              >
                На головну
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
