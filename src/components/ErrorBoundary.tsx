import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { reportClientError } from '../utils/monitoring';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportClientError(error, info.componentStack ? 'ErrorBoundary' : 'Render');
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F9FC] px-4 text-center text-[#011B42]">
          <div className="max-w-md rounded-3xl border border-[#DCE5F2] bg-white p-8 shadow-[var(--shadow-card)]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-[#B91C1C]">
              <AlertTriangle className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-5 text-[24px] font-bold">Something went wrong</h1>
            <p className="mt-2 text-[14.5px] leading-relaxed text-[#4C6485]">
              We hit an unexpected issue rendering LayerLabs. Your cart and saved items are safe in your browser.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#062758] px-6 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#0367D9]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
