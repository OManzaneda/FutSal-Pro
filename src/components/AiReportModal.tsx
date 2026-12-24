import React from 'react';
import Markdown from 'react-markdown';
import { X, Loader2 } from 'lucide-react';
import { useTranslation } from '../translations';

interface AiReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportContent: string | null;
  isLoading: boolean;
  title: string;
}

export const AiReportModal: React.FC<AiReportModalProps> = ({ isOpen, onClose, reportContent, isLoading, title }) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-white/10 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between p-4 border-b border-white/5">
          <h2 className="text-xl font-black text-white">{title}</h2>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-xl text-zinc-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto flex-1">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-64 gap-4">
              <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
              <p className="text-zinc-400 font-medium animate-pulse">Generando informe con IA...</p>
            </div>
          ) : reportContent ? (
            <div className="prose prose-invert prose-emerald max-w-none">
              <Markdown>{reportContent}</Markdown>
            </div>
          ) : (
            <div className="flex items-center justify-center h-64 text-zinc-500">
              No se pudo generar el informe.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
