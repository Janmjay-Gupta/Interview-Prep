import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './ui';

interface Props { children: ReactNode; resetKey?: string }
interface S { error: Error | null; key?: string }

export class ErrorBoundary extends Component<Props, S> {
  state: S = { error: null, key: this.props.resetKey };

  static getDerivedStateFromError(error: Error): Partial<S> { return { error }; }

  static getDerivedStateFromProps(props: Props, state: S): Partial<S> | null {
    if (props.resetKey !== state.key) return { error: null, key: props.resetKey };
    return null;
  }

  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Page crashed', error, info.componentStack); }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-lg rounded-2xl border border-danger/30 bg-danger-soft p-6">
        <h1 className="text-lg font-semibold">This page hit an error</h1>
        <p className="mt-1 text-sm text-fg-2">{this.state.error.message}. Your progress is safe. Reload the page, or head back to the dashboard.</p>
        <div className="mt-4 flex gap-2">
          <Button variant="primary" onClick={() => window.location.reload()}>Reload</Button>
          <Button onClick={() => { window.location.hash = '#/'; this.setState({ error: null }); }}>Go to dashboard</Button>
        </div>
      </div>
    );
  }
}
