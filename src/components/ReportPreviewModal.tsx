import React, { Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FileText, BarChart3, Loader2, Download, X } from 'lucide-react';
import { Match, Player, Team, Competition } from '../types';
import { lazyWithRetry } from '../lib/lazyWithRetry';

const ReportPreview = lazyWithRetry(() => import('./ReportPreview').then(m => ({ default: m.ReportPreview })));

interface ReportConfig {
  type: 'teams' | 'stats' | 'dashboard' | 'MATCH' | 'team' | 'competition_jornada';
  matchId?: string;
  teamId?: string;
  compId?: string;
}

interface ReportPreviewModalProps {
  reportConfig: ReportConfig | null;
  onClose: () => void;
  history: Match[];
  match: Match | null;
  teams: Team[];
  players: Player[];
  competitions: Competition[];
  calculatedStats: any;
  isGenerating: boolean;
  exportToText: (m: Match) => void;
  exportToCSV: (m: Match) => void;
  exportGlobalStatsToCSV: () => void;
  handleExportReportPdf: () => void;
  t: (key: any, params?: any) => string;
}

export const ReportPreviewModal: React.FC<ReportPreviewModalProps> = ({
  reportConfig,
  onClose,
  history,
  match,
  teams,
  players,
  competitions,
  calculatedStats,
  isGenerating,
  exportToText,
  exportToCSV,
  exportGlobalStatsToCSV,
  handleExportReportPdf,
  t
}) => {
  return (
    <AnimatePresence>
      {reportConfig && (
        <div className="fixed inset-0 z-[200] flex items-start justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="max-w-4xl w-full space-y-6 my-8 pb-20"
          >
            <div className="flex items-center justify-between text-white sticky top-0 z-10 bg-black/90 backdrop-blur-md p-3 -mx-4 sm:mx-0 sm:p-0 sm:bg-transparent sm:backdrop-blur-none rounded-t-xl mb-4">
              <h2 className="text-lg sm:text-2xl font-black truncate mr-2">{t('reportPreview')}</h2>
              <div className="flex items-center gap-2 shrink-0">
                <button 
                  onClick={() => {
                    if (reportConfig.type === 'MATCH' && reportConfig.matchId) {
                      const matchToExport = history.find(m => m.id === reportConfig.matchId);
                      if (matchToExport) exportToText(matchToExport);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 font-bold transition-all flex items-center gap-1.5 text-xs sm:text-sm"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>TXT</span>
                </button>
                <button 
                  onClick={() => {
                    if (reportConfig.type === 'MATCH' && reportConfig.matchId) {
                      const matchToExport = history.find(m => m.id === reportConfig.matchId);
                      if (matchToExport) exportToCSV(matchToExport);
                    } else if (reportConfig.type === 'stats') {
                      exportGlobalStatsToCSV();
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 font-bold transition-all flex items-center gap-1.5 text-xs sm:text-sm"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
                <button 
                  onClick={handleExportReportPdf}
                  disabled={isGenerating}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-black flex items-center gap-1.5 transition-all shadow-lg shadow-emerald-500/20 text-xs sm:text-sm disabled:opacity-50"
                  title="Descargar PDF"
                >
                  {isGenerating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>PDF</span>
                </button>
                <button 
                  onClick={onClose}
                  className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 transition-all flex items-center justify-center text-zinc-300 hover:text-white"
                  title={t('close')}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex justify-center">
              <Suspense fallback={<div className="py-12 text-center text-zinc-400 text-sm font-bold">Generando vista previa...</div>}>
                <ReportPreview 
                  type={reportConfig.type} 
                  data={{ 
                    teams, 
                    players, 
                    matches: match ? [...history, match] : history, 
                    matchId: reportConfig.matchId,
                    teamId: reportConfig.teamId,
                    compId: reportConfig.compId,
                    competitions,
                    calculatedStats
                  }} 
                />
              </Suspense>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
