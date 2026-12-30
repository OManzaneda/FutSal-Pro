import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught application error:", error, errorInfo);
    const msg = String(error?.message || error).toLowerCase();
    if (msg.includes('quota') || msg.includes('exceed')) {
      try {
        localStorage.removeItem('futsal_players');
        localStorage.removeItem('futsal_teams');
        localStorage.removeItem('futsal_matches');
        localStorage.removeItem('futsal_formations');
      } catch (_) {}
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleCleanAndReload = () => {
    try {
      localStorage.removeItem('futsal_players');
      localStorage.removeItem('futsal_teams');
      localStorage.removeItem('futsal_matches');
      localStorage.removeItem('futsal_formations');
      localStorage.removeItem('futsal_custom_app_icon');
      localStorage.removeItem('custom_flags');
    } catch (_) {}
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      const errMsg = (this.state.error?.message || '').toLowerCase();
      const isQuota =
        errMsg.includes('quota') ||
        errMsg.includes('exceed');
      const isChunkError =
        errMsg.includes('dynamically imported module') ||
        errMsg.includes('module script failed') ||
        errMsg.includes('loading chunk') ||
        errMsg.includes('outdated optimize dep') ||
        errMsg.includes('cannot find module') ||
        errMsg.includes('module not found');

      return (
        <div
          className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 text-center"
          style={{
            minHeight: '100vh',
            backgroundColor: '#09090b',
            color: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            textAlign: 'center',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-4 text-amber-400">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold mb-2" style={{ color: '#ffffff' }}>
            {isQuota
              ? 'Límite de memoria temporal excedido'
              : isChunkError
                ? 'Actualización pendiente en la pantalla'
                : 'Se produjo un problema inesperado'}
          </h2>
          <p className="text-sm text-zinc-400 max-w-md mb-6 leading-relaxed" style={{ color: '#a1a1aa' }}>
            {isQuota
              ? 'El almacenamiento temporal del navegador se ha saturado. Pulsa a continuación para liberar la memoria temporal (todos tus equipos, jugadores y partidos se conservan intactos en la base de datos).'
              : isChunkError
                ? 'Un módulo de la aplicación se ha actualizado en el servidor y esta pestaña tenía una versión anterior. Pulsa en recargar para continuar con normalidad.'
                : 'Se ha producido un error al procesar la pantalla. Puedes pulsar en recargar para continuar con total normalidad.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            {isQuota && (
              <button
                onClick={this.handleCleanAndReload}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20"
                style={{ backgroundColor: '#10b981', color: '#000000' }}
              >
                <Trash2 className="w-4 h-4" />
                Liberar Espacio y Recargar
              </button>
            )}
            <button
              onClick={this.handleReload}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20"
              style={{ backgroundColor: '#10b981', color: '#000000' }}
            >
              <RefreshCw className="w-4 h-4" />
              Recargar Aplicación
            </button>
            {!isQuota && (
              <button
                onClick={this.handleCleanAndReload}
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'rgba(255,255,255,0.12)', color: '#ffffff' }}
              >
                <Trash2 className="w-4 h-4" />
                Liberar Caché y Recargar
              </button>
            )}
          </div>
          {this.state.error?.message && (
            <p className="mt-8 text-xs text-zinc-600 max-w-lg font-mono break-words" style={{ color: '#71717a' }}>
              {this.state.error.message}
            </p>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}

