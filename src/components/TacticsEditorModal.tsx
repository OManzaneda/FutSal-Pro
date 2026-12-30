import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Layout, X, Trash2 } from 'lucide-react';
import { TacticsEditor } from './TacticsEditor';
import { Formation, LiveViewLayout, Match, Player, Team } from '../types';
import { convertTacticsForPitchView, detectTacticsPitchView } from './FutsalHalfPitchMarkings';
import { cn } from '../lib/utils';

interface TacticsEditorModalProps {
  isOpen: boolean;
  match: Match | null;
  teams: Team[];
  players: Player[];
  formations: Formation[];
  currentTactics: any;
  setCurrentTactics: (tactics: any) => void;
  newFormationName: string;
  setNewFormationName: (name: string) => void;
  isAddingTeam: boolean;
  isEditingTeam: string | null;
  setIsEditingTeam: (id: string | null) => void;
  pitchColor: 'blue' | 'green' | 'parquet' | 'black';
  pitchView: 'full' | 'half';
  liveViewLayout: LiveViewLayout;
  handleSwap: (p1Id: string, p2Id?: string) => void;
  saveTacticsAsFormation: (name: string) => void;
  deleteFormation: (id: string) => void;
  setMatch: (match: Match) => void;
  updateMatchData: (match: Match) => Promise<any>;
  setPitchPlayerSlots: (slots: Record<string, string>) => void;
  setTacticsResetSignal: React.Dispatch<React.SetStateAction<number>>;
  saveData: (store: string, id: string, data: any) => Promise<any>;
  setTeams: React.Dispatch<React.SetStateAction<Team[]>>;
  setTeamTactics: (tactics: any) => void;
  onClose: () => void;
  t: (key: any) => string;
}

export const TacticsEditorModal: React.FC<TacticsEditorModalProps> = ({
  isOpen,
  match,
  teams,
  players,
  formations,
  currentTactics,
  setCurrentTactics,
  newFormationName,
  setNewFormationName,
  isAddingTeam,
  isEditingTeam,
  setIsEditingTeam,
  pitchColor,
  pitchView,
  handleSwap,
  saveTacticsAsFormation,
  deleteFormation,
  setMatch,
  updateMatchData,
  setPitchPlayerSlots,
  setTacticsResetSignal,
  saveData,
  setTeams,
  setTeamTactics,
  onClose,
  t,
}) => {
  const buildPersistedFields = (positionsToSave: any) => ({
    tactics: positionsToSave,
    tacticsPitchView: pitchView,
    ...(pitchView === 'full'
      ? { tacticsFull: positionsToSave }
      : { tacticsHalf: positionsToSave }),
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[400] bg-zinc-950 flex flex-col">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            className="flex flex-col h-full w-full bg-zinc-950 overflow-hidden"
          >
            {/* Fixed Header */}
            <div className="p-4 sm:p-5 border-b border-white/10 bg-zinc-950 flex items-center justify-between shrink-0">
              <h2 className="text-lg sm:text-xl font-black flex items-center gap-2 text-white">
                <Layout className="text-emerald-500 w-5 h-5" />
                {t('tacticalPositionsTitle')}
              </h2>
              <button
                onClick={onClose}
                className="w-10 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-all border border-white/5"
              >
                <X size={20} />
              </button>
            </div>

            {/* Scrollable content area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 space-y-6 max-w-3xl mx-auto w-full">
              <TacticsEditor
                positions={currentTactics}
                onChange={setCurrentTactics}
                players={players}
                lineup={
                  match
                    ? match.isMyTeamLocal !== false
                      ? match.lineupA || []
                      : match.lineupB || []
                    : (() => {
                        const tId = isEditingTeam;
                        if (!tId) return [];
                        const teamPlayers = players.filter((p) => p.teamId === tId);
                        const gk = teamPlayers.find((p) => p.position === 'GK');
                        const cierre = teamPlayers.find((p) => p.position === 'FIXO' && p.id !== gk?.id);
                        const alaI =
                          teamPlayers.find(
                            (p) => p.position === 'ALA' && p.side === 'IZQ' && p.id !== gk?.id && p.id !== cierre?.id
                          ) || teamPlayers.find((p) => p.position === 'ALA' && p.id !== gk?.id && p.id !== cierre?.id);
                        const alaD = teamPlayers.find(
                          (p) => p.position === 'ALA' && p.id !== gk?.id && p.id !== cierre?.id && p.id !== alaI?.id
                        );
                        const pivot = teamPlayers.find(
                          (p) =>
                            p.position === 'PIVO' &&
                            p.id !== gk?.id &&
                            p.id !== cierre?.id &&
                            p.id !== alaI?.id &&
                            p.id !== alaD?.id
                        );
                        const picked = [gk, cierre, alaI, alaD, pivot].filter(Boolean) as Player[];
                        const remaining = teamPlayers
                          .filter((p) => !picked.some((pk) => pk.id === p.id))
                          .sort((a, b) => a.number - b.number);
                        return [...picked, ...remaining].slice(0, 5).map((p) => p.id);
                      })()
                }
                onSwap={handleSwap}
                pitchColor={pitchColor}
                pitchView={pitchView}
                layout="C"
              />

              <div className="bg-zinc-900/60 border border-white/5 rounded-2xl p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-black uppercase text-zinc-400 tracking-wider">
                    Guardar Nuevo Sistema Personalizado
                  </p>
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border",
                      pitchView === 'full'
                        ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                        : "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                    )}
                  >
                    {pitchView === 'full' ? 'Entera' : 'Media'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder={t('formationNamePlaceholder')}
                    className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-emerald-500 text-white"
                    value={newFormationName}
                    onChange={(e) => setNewFormationName(e.target.value)}
                  />
                  <button
                    onClick={() => saveTacticsAsFormation(newFormationName)}
                    disabled={!newFormationName.trim()}
                    className="bg-emerald-500 hover:bg-emerald-400 text-black font-bold px-6 py-2 rounded-xl transition-all disabled:opacity-50 text-sm shrink-0"
                  >
                    {t('save')}
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-black uppercase text-zinc-400 tracking-wider">Tus Sistemas Guardados</p>
                <div className="grid grid-cols-1 gap-2">
                  {(Array.isArray(formations) ? formations : [])
                    .filter((f) => {
                      if (!f || !f.id) return false;
                      const teamId = match
                        ? match.isMyTeamLocal !== false
                          ? match.teamAId
                          : match.teamBId
                        : isEditingTeam;
                      if (!teamId) return true;
                      return f.teamId === teamId || f.teamId === 'global' || !f.teamId;
                    })
                    .map((f) => {
                      const savedView = f.pitchView || detectTacticsPitchView(f.positions);
                      return (
                        <div key={f.id} className="flex gap-1.5">
                          <button
                            onClick={() => {
                              if (Array.isArray(f.positions) && f.positions.length > 0) {
                                const adapted = convertTacticsForPitchView(f.positions, savedView, pitchView);
                                setCurrentTactics(adapted);
                                if (match) {
                                  const updatedMatch = { ...match, ...buildPersistedFields(adapted) };
                                  setMatch(updatedMatch);
                                  updateMatchData(updatedMatch);
                                }
                              }
                            }}
                            className="flex-1 p-3 bg-white/5 hover:bg-white/10 rounded-xl border border-white/5 text-left transition-all"
                          >
                            <div className="flex items-center gap-2">
                              <p className="text-xs font-bold text-white">{f.name}</p>
                              <span
                                data-testid="formation-pitch-view-badge"
                                className={cn(
                                  "px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border",
                                  savedView === 'full'
                                    ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                                    : "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                                )}
                              >
                                {savedView === 'full' ? 'Entera' : 'Media'}
                              </span>
                            </div>
                            <p className="text-[10px] text-zinc-500">{t('loadPositions')}</p>
                          </button>
                          <button
                            onClick={() => {
                              if (f.positions) {
                                const adapted = convertTacticsForPitchView(f.positions, savedView, pitchView);
                                setCurrentTactics(adapted);
                                if (match) {
                                  const isLocal = match.isMyTeamLocal !== false;
                                  const updatedMatch = {
                                    ...match,
                                    ...(f.playerIds && f.playerIds.length === 5
                                      ? { [isLocal ? 'lineupA' : 'lineupB']: f.playerIds }
                                      : {}),
                                    ...buildPersistedFields(adapted),
                                  };
                                  setMatch(updatedMatch);
                                  updateMatchData(updatedMatch);
                                  setPitchPlayerSlots({});
                                  setTacticsResetSignal((s) => s + 1);
                                  onClose();
                                }
                              }
                            }}
                            className="px-4 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 rounded-xl border border-emerald-500/20 text-[10px] font-black uppercase transition-all"
                          >
                            {t('apply')}
                          </button>
                          <button
                            onClick={() => deleteFormation(f.id)}
                            className="p-3 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl border border-red-500/20 transition-colors shrink-0"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Fixed Footer */}
            <div className="p-4 border-t border-white/10 bg-zinc-950/90 backdrop-blur-md shrink-0 flex gap-3 max-w-3xl mx-auto w-full justify-end">
              <button
                onClick={onClose}
                className="px-5 py-3 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-white font-bold rounded-xl text-xs sm:text-sm transition-all"
              >
                {t('cancel')}
              </button>
              <button
                onClick={async () => {
                  if (match) {
                    const updatedMatch = { ...match, ...buildPersistedFields(currentTactics) };
                    setMatch(updatedMatch);
                    await updateMatchData(updatedMatch);
                  } else if (isEditingTeam && !isAddingTeam) {
                    const teamToUpdate = teams.find((tm) => tm.id === isEditingTeam);
                    if (teamToUpdate) {
                      const updatedTeam = { ...teamToUpdate, ...buildPersistedFields(currentTactics) };
                      await saveData('teams', isEditingTeam, updatedTeam);
                      setTeams((prev) => prev.map((tm) => (tm.id === isEditingTeam ? updatedTeam : tm)));
                    }
                    setIsEditingTeam(null);
                  } else {
                    setTeamTactics(currentTactics);
                  }
                  setPitchPlayerSlots({});
                  setTacticsResetSignal((s) => s + 1);
                  onClose();
                }}
                className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-xl text-xs sm:text-sm transition-all shadow-lg shadow-emerald-500/20"
              >
                {match ? t('applyToMatch') : t('accept')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
