
"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    // Send error to the parent window
    window.parent.postMessage({
        type: 'PREVIEW_ERROR',
        error: {
            message: error.message,
            stack: error.stack,
        }
    }, window.location.origin);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '1rem', color: 'red', backgroundColor: '#fee2e2', border: '1px solid red', borderRadius: '0.5rem' }}>
          <h1>Something went wrong.</h1>
          <details style={{ whiteSpace: 'pre-wrap' }}>
            {this.state.error && this.state.error.toString()}
            <br />
            {this.state.error?.stack}
          </details>
          <p>The development team has been notified and is working on a fix.</p>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

    