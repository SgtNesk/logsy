import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-base-200">
          <div className="card bg-base-100 shadow-xl max-w-md w-full mx-4">
            <div className="card-body text-center gap-4">
              <div className="text-6xl">💥</div>
              <h2 className="card-title justify-center text-xl">Qualcosa è andato storto</h2>
              <p className="text-base-content/60 text-sm">
                {this.state.error?.message || "Si è verificato un errore imprevisto."}
              </p>
              <div className="card-actions justify-center mt-2">
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => window.location.reload()}
                >
                  🔄 Ricarica la pagina
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => { window.location.href = "/"; }}
                >
                  🏠 Torna alla home
                </button>
              </div>
              {import.meta.env.DEV && (
                <details className="text-left mt-2">
                  <summary className="text-xs text-base-content/40 cursor-pointer">Dettagli errore (dev)</summary>
                  <pre className="text-xs bg-base-200 p-3 rounded mt-2 overflow-auto max-h-40">
                    {this.state.error?.stack}
                  </pre>
                </details>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
