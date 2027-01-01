import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home, ShieldAlert } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.setState({ error, errorInfo });
  }

  private handleReload = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    } else {
      window.location.reload();
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[450px] flex items-center justify-center p-6 bg-white text-slate-900 rounded-3xl border border-slate-200 m-4 shadow-sm text-right font-cairo">
          <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200/80 p-7 sm:p-9 text-center space-y-6 shadow-xl">
            <div className="w-16 h-16 rounded-3xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto shadow-sm">
              <ShieldAlert className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="text-lg sm:text-xl font-black text-slate-900">
                {this.props.fallbackTitle || 'تحديث مؤقت للنظام'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                {this.props.fallbackMessage ||
                  'حدث تحديث أو استجابة غير متوقعة، اضغط إعادة المحاولة للعودة واستئناف العمل مباشرة.'}
              </p>
            </div>

            {this.state.error && (
              <div className="bg-rose-50/80 p-3.5 rounded-2xl border border-rose-200 text-xs text-rose-700 font-mono text-left overflow-x-auto max-h-32 shadow-inner">
                {this.state.error.toString()}
              </div>
            )}

            <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs transition flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-200 active:scale-95"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة المحاولة والتحديث 🔄</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  window.location.href = window.location.pathname;
                }}
                className="px-5 py-3 rounded-2xl bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs transition flex items-center gap-2 cursor-pointer border border-slate-200"
              >
                <Home className="w-4 h-4" />
                <span>العودة للرئيسية</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
