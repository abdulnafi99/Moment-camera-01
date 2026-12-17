import React from 'react';

interface WeddingErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class WeddingErrorBoundary extends React.Component<
  { children: React.ReactNode },
  WeddingErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): WeddingErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ralat tidak dijangka berlaku.',
    };
  }

  override componentDidCatch(error: Error) {
    console.error('WeddingApp ErrorBoundary:', error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#FAF6EE] text-[#2C2824] p-6">
          <div className="max-w-sm w-full rounded-2xl border border-[#C8A45D] bg-[#FDFBF6] p-6 text-center space-y-4 shadow-md">
            <h1 className="font-display text-xl font-semibold">
              Gangguan Sambungan Awan
            </h1>
            <p className="text-xs text-[#5F7464] leading-relaxed">
              Aplikasi menghadapi masalah menyambung ke pangkalan data awan. Sila muat semula halaman ini.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#5F7464] text-white text-xs font-semibold cursor-pointer"
            >
              Muat Semula Aplikasi
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
