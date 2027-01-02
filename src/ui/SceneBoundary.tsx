import { Component, type ReactNode } from 'react'

/**
 * If the 3D view ever throws, show a small message with the error and a retry button instead of a
 * blank page; the rest of the site keeps working. The error text helps us find the cause.
 */
export class SceneBoundary extends Component<{ fallback?: (retry: () => void) => ReactNode; children: ReactNode; label: string; retry: string }, { error: string | null; key: number }> {
  state = { error: null as string | null, key: 0 }
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }
  }
  componentDidCatch(e: unknown) {
    console.error('3D view error', e)
  }
  render() {
    if (this.state.error && this.props.fallback)
      return this.props.fallback(() => this.setState(s => ({error: null, key: s.key + 1})))
    if (this.state.error)
      return (
        <div className="loading">
          <span>{this.props.label}</span>
          <button className="btn primary sm" onClick={() => this.setState((s) => ({ error: null, key: s.key + 1 }))}>
            {this.props.retry}
          </button>
          <small className="scene-err">{this.state.error}</small>
        </div>
      )
    return <div key={this.state.key} style={{ display: 'contents' }}>{this.props.children}</div>
  }
}
