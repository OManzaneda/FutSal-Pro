import React, { useState } from 'react';
import { X, Copy, Check, ExternalLink, Trophy, Calendar, Shield, Hash, HelpCircle, Users, Layers, MapPin } from 'lucide-react';
import { Competition, Team, Match } from '../types';

interface CompetitionIdsModalProps {
  isOpen: boolean;
  onClose: () => void;
  competition: Competition | null;
  teams: Team[];
  matches: Match[];
}

export const CompetitionIdsModal: React.FC<CompetitionIdsModalProps> = ({
  isOpen,
  onClose,
  competition,
  teams,
  matches,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!isOpen || !competition) return null;

  const handleCopy = (text: string | undefined, label: string) => {
    if (!text) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Error copying text:', err);
    }
  };

  const compTeam = teams.find(t => t.id === competition.teamId);
  const compMatches = matches.filter(m => m.competitionId === competition.id);
  const rawSeasonCode = competition.fcfSeasonId || competition.temporadaId || competition.season || '22';
  const seasonCode = rawSeasonCode === '24' || rawSeasonCode === '26' || rawSeasonCode === '2026-2027' ? '22' : (rawSeasonCode === '23' || rawSeasonCode === '2025-2026' ? '21' : rawSeasonCode);

  const participatingTeams = (competition.participatingTeamIds || []).map(id => {
    const foundTeam = teams.find(t => t.id === id);
    return {
      id,
      name: foundTeam?.name || `Equipo ${id}`,
      category: foundTeam?.category,
    };
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col p-3 sm:p-6 overflow-y-auto">
      <div className="max-w-4xl w-full mx-auto bg-zinc-900 border border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]">
        {/* Modal Header */}
        <div className="p-4 sm:p-6 bg-gradient-to-r from-zinc-900 via-zinc-800 to-zinc-900 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 shadow-inner">
              <HelpCircle className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-extrabold text-[10px] uppercase border border-amber-500/30">
                  Consulta de IDs
                </span>
                {competition.division && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-extrabold text-[10px] uppercase border border-emerald-500/30" title="División Territorial">
                    <MapPin className="w-3 h-3 text-emerald-400" />
                    {competition.division}
                  </span>
                )}
                {competition.stage && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-extrabold text-[10px] uppercase border border-amber-500/30" title="Fase de la competición">
                    <Layers className="w-3 h-3 text-amber-400" />
                    {competition.stage}
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white leading-snug line-clamp-2 break-words mt-0.5">
                {competition.name}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 sm:p-2.5 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-all border border-white/10 shrink-0 cursor-pointer"
            title="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 sm:p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1">
          {/* Main Identifiers Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* ID Local */}
            <div className="bg-zinc-950/80 border border-emerald-500/30 rounded-2xl p-4 space-y-2 relative group hover:border-emerald-500/60 transition-all">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Hash className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-black uppercase text-zinc-400 tracking-wider">
                    ID Local de la Competición
                  </span>
                </div>
                <button
                  onClick={() => handleCopy(competition.id, 'id')}
                  className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedField === 'id' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'id' ? '¡Copiado!' : 'Copiar'}</span>
                </button>
              </div>
              <div className="bg-zinc-900 border border-white/5 rounded-xl p-3 text-sm font-mono font-bold text-emerald-300 break-all select-all">
                {competition.id}
              </div>
              <p className="text-[11px] text-zinc-500 font-medium">
                Identificador único interno generado en la aplicación.
              </p>
            </div>

            {/* ID Grupo FCF */}
            <div className="bg-zinc-950/80 border border-amber-500/30 rounded-2xl p-4 space-y-2 relative group hover:border-amber-500/60 transition-all">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-black uppercase text-zinc-400 tracking-wider">
                    ID Grupo FCF (fcfGrupId)
                  </span>
                </div>
                {competition.fcfGrupId && (
                  <button
                    onClick={() => handleCopy(competition.fcfGrupId, 'fcfGrupId')}
                    className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedField === 'fcfGrupId' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === 'fcfGrupId' ? '¡Copiado!' : 'Copiar'}</span>
                  </button>
                )}
              </div>
              <div className="bg-zinc-900 border border-white/5 rounded-xl p-3 text-sm font-mono font-bold text-amber-300 break-all select-all">
                {competition.fcfGrupId || <span className="text-zinc-600 italic">No asignado</span>}
              </div>
              <p className="text-[11px] text-zinc-500 font-medium">
                Código del grupo de la liga en el servidor oficial de la FCF.
              </p>
            </div>

            {/* ID Competición FCF */}
            <div className="bg-zinc-950/80 border border-blue-500/30 rounded-2xl p-4 space-y-2 relative group hover:border-blue-500/60 transition-all">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-blue-400" />
                  <span className="text-xs font-black uppercase text-zinc-400 tracking-wider">
                    ID Competición FCF (fcfCompId)
                  </span>
                </div>
                {competition.fcfCompId && (
                  <button
                    onClick={() => handleCopy(competition.fcfCompId, 'fcfCompId')}
                    className="px-2.5 py-1 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedField === 'fcfCompId' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === 'fcfCompId' ? '¡Copiado!' : 'Copiar'}</span>
                  </button>
                )}
              </div>
              <div className="bg-zinc-900 border border-white/5 rounded-xl p-3 text-sm font-mono font-bold text-blue-300 break-all select-all">
                {competition.fcfCompId || <span className="text-zinc-600 italic">No asignado</span>}
              </div>
              <p className="text-[11px] text-zinc-500 font-medium">
                Identificador del torneo matriz en las apis oficiales.
              </p>
            </div>

            {/* Temporada FCF */}
            <div className="bg-zinc-950/80 border border-purple-500/30 rounded-2xl p-4 space-y-2 relative group hover:border-purple-500/60 transition-all">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-purple-400" />
                  <span className="text-xs font-black uppercase text-zinc-400 tracking-wider">
                    Código Temporada FCF
                  </span>
                </div>
                <button
                  onClick={() => handleCopy(seasonCode, 'seasonCode')}
                  className="px-2.5 py-1 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedField === 'seasonCode' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'seasonCode' ? '¡Copiado!' : 'Copiar'}</span>
                </button>
              </div>
              <div className="bg-zinc-900 border border-white/5 rounded-xl p-3 text-sm font-mono font-bold text-purple-300 break-all select-all flex items-center justify-between">
                <span>Código FCF: {seasonCode}</span>
                {competition.season && (
                  <span className="text-xs font-sans font-bold text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded">
                    {competition.season}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-500 font-medium">
                Código de temporada FCF (Ej: 22 = 2024-2025, 24 = 2025-2026).
              </p>
            </div>
          </div>

          {/* Enlace Oficial FCF */}
          {competition.fcfUrl && (
            <div className="bg-zinc-950/80 border border-white/10 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase text-zinc-400 tracking-wider">
                  URL Oficial FCF
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(competition.fcfUrl, 'fcfUrl')}
                    className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-white/10 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedField === 'fcfUrl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === 'fcfUrl' ? '¡Copiado!' : 'Copiar URL'}</span>
                  </button>
                  <a
                    href={competition.fcfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Abrir FCF</span>
                  </a>
                </div>
              </div>
              <div className="bg-zinc-900 border border-white/5 rounded-xl p-3 text-xs font-mono font-bold text-blue-300 break-all select-all">
                {competition.fcfUrl}
              </div>
            </div>
          )}

          {/* Equipo Principal Vinculado */}
          <div className="bg-zinc-950/80 border border-white/10 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-black uppercase text-zinc-400 tracking-wider flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span>Equipo Principal Asignado</span>
            </h3>
            {compTeam ? (
              <div className="flex items-center justify-between bg-zinc-900 border border-white/5 rounded-xl p-3 flex-wrap gap-2">
                <div>
                  <p className="text-sm font-black text-white">{compTeam.name}</p>
                  <p className="text-xs font-mono text-zinc-400">ID: {compTeam.id}</p>
                </div>
                <button
                  onClick={() => handleCopy(compTeam.id, 'teamId')}
                  className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-white/10 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedField === 'teamId' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'teamId' ? '¡Copiado!' : 'Copiar ID'}</span>
                </button>
              </div>
            ) : (
              <p className="text-xs text-zinc-500 italic bg-zinc-900 p-3 rounded-xl border border-white/5">
                No hay un equipo específico asignado a esta competición (Competición global).
              </p>
            )}
          </div>

          {/* Equipos Participantes */}
          {participatingTeams.length > 0 && (
            <div className="bg-zinc-950/80 border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase text-zinc-400 tracking-wider flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-400" />
                  <span>Equipos Participantes ({participatingTeams.length})</span>
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                {participatingTeams.map(t => (
                  <div key={t.id} className="flex items-center justify-between bg-zinc-900/90 border border-white/5 rounded-xl p-2.5 gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">{t.name}</p>
                      <p className="text-[10px] font-mono text-zinc-500 truncate">ID: {t.id}</p>
                    </div>
                    <button
                      onClick={() => handleCopy(t.id, `team_${t.id}`)}
                      className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-lg transition-all shrink-0 cursor-pointer"
                      title="Copiar ID del equipo"
                    >
                      {copiedField === `team_${t.id}` ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Resumen de Partidos */}
          <div className="bg-zinc-950/80 border border-white/10 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-black uppercase text-zinc-400 tracking-wider">Partidos Registrados</p>
              <p className="text-lg font-black text-white">{compMatches.length} partidos vinculados</p>
            </div>
            <span className="px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-black text-xs">
              Competición Activa
            </span>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-zinc-900 border-t border-white/10 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
          >
            Aceptar
          </button>
        </div>
      </div>
    </div>
  );
};
