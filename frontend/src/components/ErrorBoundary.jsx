import React from 'react';

class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error: error.message };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-surface">
          <div className="text-text-primary bg-surface-muted p-6 rounded-xl shadow-lg border border-border">
            <h2 className="text-xl font-semibold mb-2 text-error">Something went wrong:</h2>
            <p className="text-text-secondary">{this.state.error}</p>
            <p className="mt-2 text-sm text-text-muted">Check the console for details.</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
