import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from './ui/Feedback';

interface State {
  error: Error | null;
}

/** Last line of defence for render errors: show a recoverable error instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorState
          message="An unexpected error occurred. Reloading the page usually fixes it."
          onRetry={() => window.location.reload()}
        />
      );
    }
    return this.props.children;
  }
}
