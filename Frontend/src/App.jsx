import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { AppStoreProvider } from './store/useAppStore';
import { router } from './app/router';

class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#0B0D12] text-[#F1F5F9] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#121620] border border-red-500/30 p-6 space-y-3">
            <h1 className="text-lg font-semibold text-red-400">Unable to load Cortex AI</h1>
            <p className="text-xs text-[#94A3B8] break-words">
              {this.state.error?.message || 'An unexpected startup error occurred.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-[#8B7CFF] text-[#0B0D12] text-xs font-semibold cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App = () => {
  return (
    <RootErrorBoundary>
      <AppStoreProvider>
        <RouterProvider router={router} />
      </AppStoreProvider>
    </RootErrorBoundary>
  );
};

export default App;
