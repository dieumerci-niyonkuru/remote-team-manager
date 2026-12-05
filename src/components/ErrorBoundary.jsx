import { Component } from 'react'

const ERROR_MESSAGES = {
  ChunkLoadError: 'The app was updated. Please refresh to get the latest version.',
  TypeError: 'Something unexpected happened. Please try again.',
  NetworkError: 'Unable to connect. Please check your internet connection.',
  default: 'Something went wrong. Please try refreshing the page.',
};

function getErrorMessage(error) {
  if (!error) return ERROR_MESSAGES.default;
  const name = error.name || '';
  if (name === 'ChunkLoadError' || error.message?.includes('Loading chunk')) return ERROR_MESSAGES.ChunkLoadError;
  if (error.message?.includes('NetworkError') || error.message?.includes('Failed to fetch')) return ERROR_MESSAGES.NetworkError;
  return ERROR_MESSAGES.default;
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info)
  }

  render() {
    if (this.state.hasError) {
      const message = getErrorMessage(this.state.error);
      return (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          minHeight: '60vh', padding: 40, textAlign: 'center', gap: 20,
        }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: 'rgba(25,118,210,0.08)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1976D2" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text, #0f172a)', margin: '0 0 8px', letterSpacing: '-0.02em' }}>
              Oops! Something went wrong
            </h2>
            <p style={{ color: 'var(--text2, #64748b)', maxWidth: 420, lineHeight: 1.6, fontSize: 14, margin: '0 auto' }}>
              {message}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <button
              onClick={() => window.location.reload()}
              style={{
                padding: '10px 24px', borderRadius: 10,
                background: 'linear-gradient(135deg, #1976D2, #2196F3)',
                color: '#fff', border: 'none', cursor: 'pointer',
                fontWeight: 700, fontSize: 13, fontFamily: 'inherit',
                boxShadow: '0 4px 14px rgba(25,118,210,0.3)',
                transition: '0.2s',
              }}
            >
              Refresh Page
            </button>
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              style={{
                padding: '10px 24px', borderRadius: 10,
                background: 'transparent', color: 'var(--text2, #64748b)',
                border: '1px solid var(--border, #e2e8f0)',
                cursor: 'pointer', fontWeight: 600, fontSize: 13,
                fontFamily: 'inherit',
              }}
            >
              Try Again
            </button>
          </div>
          {import.meta.env.DEV && this.state.error && (
            <details style={{ marginTop: 8, maxWidth: 600, width: '100%' }}>
              <summary style={{ fontSize: 12, color: '#94a3b8', cursor: 'pointer' }}>Technical details</summary>
              <pre style={{
                marginTop: 8, padding: 14, background: 'rgba(239,68,68,0.06)',
                border: '1px solid rgba(239,68,68,0.15)', borderRadius: 10,
                fontSize: 11, color: '#dc2626', textAlign: 'left', overflow: 'auto', whiteSpace: 'pre-wrap',
              }}>
                {this.state.error.toString()}
              </pre>
            </details>
          )}
        </div>
      )
    }
    return this.props.children
  }
}
