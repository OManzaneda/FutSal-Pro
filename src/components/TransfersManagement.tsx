import React, { useState, useEffect } from 'react';
import { Player, Team, Loan } from '../types';
import { loanService } from '../services/loanService';

interface TransfersManagementProps {
  players?: Player[];
  teams?: Team[];
}

export const TransfersManagement: React.FC<TransfersManagementProps> = ({ players = [], teams = [] }) => {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [newLoan, setNewLoan] = useState({ playerId: '', type: 'sporadic' as 'sporadic' | 'seasonal', remainingMatches: 0 });

  const safePlayers = Array.isArray(players) ? players : [];
  const safeLoans = Array.isArray(loans) ? loans : [];

  useEffect(() => {
    loadLoans();
  }, []);

  const loadLoans = async () => {
    try {
      const data = await loanService.getAll();
      setLoans(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Error loading loans:', e);
      setLoans([]);
    }
  };

  const handleCreateLoan = async () => {
    if (!newLoan.playerId) return;
    try {
      await loanService.create({
        playerId: newLoan.playerId,
        type: newLoan.type,
        startDate: Date.now(),
        remainingMatches: newLoan.type === 'sporadic' ? newLoan.remainingMatches : undefined,
        active: true
      });
      setNewLoan({ playerId: '', type: 'sporadic', remainingMatches: 0 });
      await loadLoans();
    } catch (e) {
      console.error('Error creating loan:', e);
    }
  };

  const handleRemoveLoan = async (id: string) => {
    try {
      await loanService.remove(id);
      await loadLoans();
    } catch (e) {
      console.error('Error removing loan:', e);
    }
  };

  return (
    <div className="p-4 bg-zinc-900 rounded-lg text-zinc-100">
      <h2 className="text-xl font-bold text-white mb-4">Gestión de Transferencias / Cesiones</h2>
      
      <div className="mb-8 p-4 bg-zinc-800 rounded-lg border border-white/5">
        <h3 className="text-lg font-semibold text-white mb-3">Crear nueva cesión</h3>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-zinc-400 mb-1">Jugador</label>
            <select 
              className="w-full p-2.5 bg-zinc-700 border border-zinc-600 text-white rounded-xl text-sm" 
              value={newLoan.playerId} 
              onChange={e => setNewLoan({...newLoan, playerId: e.target.value})}
            >
              <option value="">Selecciona un jugador</option>
              {safePlayers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-400 mb-1">Tipo de Cesión</label>
            <select 
              className="w-full p-2.5 bg-zinc-700 border border-zinc-600 text-white rounded-xl text-sm" 
              value={newLoan.type} 
              onChange={e => setNewLoan({...newLoan, type: e.target.value as 'sporadic' | 'seasonal'})}
            >
              <option value="sporadic">Esporádica (por partidos)</option>
              <option value="seasonal">Temporada completa</option>
            </select>
          </div>

          {newLoan.type === 'sporadic' && (
            <div>
              <label className="block text-xs font-bold text-zinc-400 mb-1">Número de Partidos</label>
              <input 
                type="number" 
                min="1" 
                className="w-full p-2.5 bg-zinc-700 border border-zinc-600 text-white rounded-xl text-sm" 
                placeholder="Ej. 3" 
                value={newLoan.remainingMatches || ''} 
                onChange={e => setNewLoan({...newLoan, remainingMatches: parseInt(e.target.value) || 0})} 
              />
            </div>
          )}

          <button 
            type="button"
            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold text-white rounded-xl transition-all shadow-md active:scale-95" 
            onClick={handleCreateLoan}
          >
            Crear Cesión
          </button>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-white mb-3">Cesiones activas</h3>
        {safeLoans.length === 0 ? (
          <p className="text-sm text-zinc-400 italic">No hay cesiones activas actualmente.</p>
        ) : (
          <ul className="space-y-2">
            {safeLoans.map(loan => {
              const playerObj = safePlayers.find(p => p.id === loan.playerId);
              return (
                <li key={loan.id} className="text-zinc-200 flex justify-between items-center p-3 bg-zinc-800/80 border border-white/5 rounded-xl text-sm">
                  <div>
                    <span className="font-bold text-white">{playerObj?.name || 'Jugador Desconocido'}</span>
                    <span className="ml-2 text-xs text-amber-400 font-mono">({loan.type === 'sporadic' ? `${loan.remainingMatches} partidos` : 'Temporada'})</span>
                  </div>
                  <button 
                    type="button"
                    className="text-red-400 hover:text-red-300 text-xs font-bold px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 transition-colors" 
                    onClick={() => handleRemoveLoan(loan.id)}
                  >
                    Eliminar
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
