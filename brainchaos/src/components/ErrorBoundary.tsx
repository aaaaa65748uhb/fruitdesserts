import { Component, type ReactNode } from 'react';

/** Keeps the app alive if one screen throws: shows a soft fallback and recovers on the next screen change. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.error('screen error', e);
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }
  render() {
    if (this.state.failed)
      return (
        <div className="relative z-10 grid min-h-[100dvh] place-items-center p-6 text-center">
          <div className="glass rounded-3xl p-6">
            <div className="text-5xl">🤯</div>
            <div className="mt-2 font-display text-2xl">אופס, משהו התבלבל</div>
            <div className="mt-1 text-white/70">המשחק ממשיך — המסך יתעדכן בעוד רגע.</div>
            <button className="mt-4 rounded-2xl bg-electric px-5 py-2 font-bold" onClick={() => location.reload()}>
              רענון
            </button>
          </div>
        </div>
      );
    return this.props.children;
  }
}
