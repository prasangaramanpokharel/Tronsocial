'use client'

interface GlobalErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html>
      <body>
        <div style={styles.container}>
          <div style={styles.card}>
            <h1 style={styles.title}>Critical Error</h1>
            <p style={styles.description}>
              A critical error occurred. Please refresh the page or contact support.
            </p>

            <div style={styles.errorBox}>
              <p style={styles.errorText}>{error.message}</p>
              {error.digest && (
                <p style={styles.digestText}>Error ID: {error.digest}</p>
              )}
            </div>

            <div style={styles.buttonContainer}>
              <button onClick={reset} style={{ ...styles.button, ...styles.primaryButton }}>
                Refresh Page
              </button>
              <button
                onClick={() => (window.location.href = '/')}
                style={{ ...styles.button, ...styles.secondaryButton }}
              >
                Go Home
              </button>
            </div>

            <details style={styles.details}>
              <summary style={styles.summary}>Error Details</summary>
              <pre style={styles.pre}>{error.stack}</pre>
            </details>
          </div>
        </div>
      </body>
    </html>
  )
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f9fafb',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  } as React.CSSProperties,
  card: {
    maxWidth: '448px',
    width: '100%',
    padding: '32px',
    backgroundColor: 'white',
    borderRadius: '8px',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
  } as React.CSSProperties,
  title: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#111827',
    margin: '0 0 8px 0',
  } as React.CSSProperties,
  description: {
    marginTop: '8px',
    color: '#4b5563',
    fontSize: '14px',
  } as React.CSSProperties,
  errorBox: {
    marginTop: '24px',
    padding: '16px',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '6px',
  } as React.CSSProperties,
  errorText: {
    fontSize: '14px',
    color: '#b91c1c',
    fontFamily: 'monospace',
    margin: '0',
  } as React.CSSProperties,
  digestText: {
    fontSize: '12px',
    color: '#a16161',
    marginTop: '8px',
    margin: '8px 0 0 0',
  } as React.CSSProperties,
  buttonContainer: {
    marginTop: '24px',
    display: 'flex',
    gap: '12px',
  } as React.CSSProperties,
  button: {
    flex: 1,
    padding: '10px 16px',
    fontSize: '14px',
    fontWeight: '500',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    transition: 'all 0.2s',
  } as React.CSSProperties,
  primaryButton: {
    backgroundColor: '#3b82f6',
    color: 'white',
  } as React.CSSProperties,
  secondaryButton: {
    backgroundColor: '#e5e7eb',
    color: '#1f2937',
  } as React.CSSProperties,
  details: {
    marginTop: '16px',
    fontSize: '12px',
    color: '#6b7280',
  } as React.CSSProperties,
  summary: {
    cursor: 'pointer',
    fontWeight: '500',
  } as React.CSSProperties,
  pre: {
    marginTop: '8px',
    padding: '8px',
    backgroundColor: '#f3f4f6',
    borderRadius: '4px',
    overflow: 'auto',
    fontSize: '11px',
    margin: '8px 0 0 0',
  } as React.CSSProperties,
}
