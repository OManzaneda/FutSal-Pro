import React, { useState, useEffect, useRef } from 'react';
import { Sliders, Maximize2, Trash2, Edit3, Eye, EyeOff, RotateCcw, Check, Sparkles, X, ChevronRight, ShieldAlert, Move, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Undo2, Redo2, Image as ImageIcon } from 'lucide-react';

interface SUEditorState {
  enabled: boolean;
  deletedSelectors: string[];
  customTexts: Record<string, string>;
  customStyles: Record<string, {
    width?: string;
    height?: string;
    padding?: string;
    fontSize?: string;
    translateX?: number;
    translateY?: number;
    iconHidden?: boolean;
    align?: 'left' | 'center' | 'right' | 'between';
    hidden?: boolean;
  }>;
}

export const useSuperUserEditor = () => {
  const [history, setHistory] = useState<SUEditorState[]>(() => {
    try {
      const saved = localStorage.getItem('futsal_su_editor_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return [{
            enabled: !!parsed.enabled,
            deletedSelectors: Array.isArray(parsed.deletedSelectors) ? parsed.deletedSelectors : [],
            customTexts: parsed.customTexts && typeof parsed.customTexts === 'object' ? parsed.customTexts : {},
            customStyles: parsed.customStyles && typeof parsed.customStyles === 'object' ? parsed.customStyles : {}
          }];
        }
      }
    } catch (e) {}
    return [{ enabled: false, deletedSelectors: [], customTexts: {}, customStyles: {} }];
  });

  const [historyIndex, setHistoryIndex] = useState(0);

  const suState = history[historyIndex] || { enabled: false, deletedSelectors: [], customTexts: {}, customStyles: {} };

  const pushState = (newState: SUEditorState) => {
    const updatedHistory = history.slice(0, historyIndex + 1);
    updatedHistory.push(newState);
    setHistory(updatedHistory);
    setHistoryIndex(updatedHistory.length - 1);
    try {
      localStorage.setItem('futsal_su_editor_config', JSON.stringify(newState));
    } catch (e) {}
  };

  const undo = () => {
    if (historyIndex > 0) {
      const newIdx = historyIndex - 1;
      setHistoryIndex(newIdx);
      try {
        localStorage.setItem('futsal_su_editor_config', JSON.stringify(history[newIdx]));
      } catch (e) {}
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const newIdx = historyIndex + 1;
      setHistoryIndex(newIdx);
      try {
        localStorage.setItem('futsal_su_editor_config', JSON.stringify(history[newIdx]));
      } catch (e) {}
    }
  };

  const toggleSuMode = () => {
    const newState = { ...suState, enabled: !suState.enabled };
    pushState(newState);
  };

  const setSuEnabled = (enabled: boolean) => {
    const newState = { ...suState, enabled };
    pushState(newState);
  };

  const deleteElementSelector = (selector: string) => {
    const newState = {
      ...suState,
      deletedSelectors: [...(Array.isArray(suState?.deletedSelectors) ? suState.deletedSelectors : []), selector]
    };
    pushState(newState);
  };

  const updateElementStyle = (selector: string, updates: any) => {
    const newState = {
      ...suState,
      customStyles: {
        ...(suState?.customStyles || {}),
        [selector]: {
          ...((suState?.customStyles && suState.customStyles[selector]) || {}),
          ...updates
        }
      }
    };
    pushState(newState);
  };

  const updateElementText = (selector: string, newText: string) => {
    const newState = {
      ...suState,
      customTexts: {
        ...(suState?.customTexts || {}),
        [selector]: newText
      }
    };
    pushState(newState);
  };

  const resetStyles = () => {
    const newState = { enabled: !!suState?.enabled, deletedSelectors: [], customTexts: {}, customStyles: {} };
    pushState(newState);
  };

  return { 
    suState, 
    toggleSuMode, 
    setSuEnabled, 
    deleteElementSelector, 
    updateElementStyle, 
    updateElementText, 
    resetStyles,
    undo,
    redo,
    canUndo: historyIndex > 0,
    canRedo: historyIndex < history.length - 1
  };
};

interface SuperUserToolbarProps {
  suState: SUEditorState;
  onToggle: () => void;
  onReset: () => void;
  onDeleteSelector: (selector: string) => void;
  onUpdateText: (selector: string, text: string) => void;
  onUpdateStyle: (selector: string, updates: any) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export const SuperUserToolbar: React.FC<SuperUserToolbarProps> = ({
  suState,
  onToggle,
  onReset,
  onDeleteSelector,
  onUpdateText,
  onUpdateStyle,
  onUndo,
  onRedo,
  canUndo,
  canRedo
}) => {
  const [inspecting, setInspecting] = useState(false);
  const [hoveredElement, setHoveredElement] = useState<HTMLElement | null>(null);
  const [selectedElement, setSelectedElement] = useState<HTMLElement | null>(null);
  const [editTextModalOpen, setEditTextModalOpen] = useState(false);
  const [currentEditText, setCurrentEditText] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  // Draggable toolbar state with Pointer Events
  const [position, setPosition] = useState({ x: 20, y: 80 });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; initialX: number; initialY: number }>({ startX: 0, startY: 0, initialX: 20, initialY: 80 });

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, input, select, textarea, .no-drag')) return;
    setIsDragging(true);
    const target = e.currentTarget as HTMLElement;
    try {
      target.setPointerCapture(e.pointerId);
    } catch (err) {}
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialX: position.x,
      initialY: position.y
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPosition({
      x: Math.max(10, Math.min(window.innerWidth - 60, dragRef.current.initialX + dx)),
      y: Math.max(10, Math.min(window.innerHeight - 60, dragRef.current.initialY + dy))
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setIsDragging(false);
    const target = e.currentTarget as HTMLElement;
    try {
      target.releasePointerCapture(e.pointerId);
    } catch (err) {}
  };

  // Apply hidden selectors and custom styles via style tag
  useEffect(() => {
    let styleEl = document.getElementById('su-dynamic-styles');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'su-dynamic-styles';
      document.head.appendChild(styleEl);
    }
    const deletedSelectors = suState?.deletedSelectors || [];
    const customStyles = suState?.customStyles || {};

    let css = deletedSelectors.map(sel => `${sel} { display: none !important; }`).join('\n');
    
    Object.entries(customStyles).forEach(([sel, st]: [string, any]) => {
      let rules = [];
      if (st.width) rules.push(`width: ${st.width} !important;`);
      if (st.height) rules.push(`height: ${st.height} !important;`);
      if (st.padding) rules.push(`padding: ${st.padding} !important;`);
      if (st.fontSize) rules.push(`font-size: ${st.fontSize} !important;`);
      if (st.translateX != null || st.translateY != null) {
        rules.push(`transform: translate(${st.translateX || 0}px, ${st.translateY || 0}px) !important;`);
      }
      if (st.iconHidden) {
        rules.push(`svg, i, img { display: none !important; }`);
      }
      if (rules.length > 0) {
        css += `\n${sel} { ${rules.join(' ')} }`;
      }
    });

    styleEl.textContent = css;
  }, [suState?.deletedSelectors, suState?.customStyles]);

  // Inspector click listener
  useEffect(() => {
    if (!suState?.enabled || !inspecting) return;

    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target && !target.closest('#su-floating-toolbar')) {
        setHoveredElement(target);
      }
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target && !target.closest('#su-floating-toolbar')) {
        e.preventDefault();
        e.stopPropagation();
        const elementToSelect = e.shiftKey && target.parentElement ? target.parentElement : target;
        setSelectedElement(elementToSelect);
        setInspecting(false);
      }
    };

    document.addEventListener('mouseover', handleMouseOver, true);
    document.addEventListener('click', handleClick, true);

    return () => {
      document.removeEventListener('mouseover', handleMouseOver, true);
      document.removeEventListener('click', handleClick, true);
      setHoveredElement(null);
    };
  }, [suState?.enabled, inspecting]);

  // Highlight hovered element
  useEffect(() => {
    if (hoveredElement && inspecting) {
      hoveredElement.style.outline = '2px dashed #f59e0b';
      hoveredElement.style.outlineOffset = '2px';
      return () => {
        hoveredElement.style.outline = '';
        hoveredElement.style.outlineOffset = '';
      };
    }
  }, [hoveredElement, inspecting]);

  const getCssSelector = (el: HTMLElement): string => {
    if (el.id) return `#${el.id}`;
    let path = el.tagName.toLowerCase();
    if (el.className && typeof el.className === 'string') {
      const classes = el.className.split(' ').filter(c => c && !c.startsWith('hover:') && !c.startsWith('active:') && !c.startsWith('md:') && !c.startsWith('z-[')).join('.');
      if (classes) path += `.${classes}`;
    }
    return path;
  };

  if (!suState || !suState.enabled) {
    return null;
  }

  const currentSel = selectedElement ? getCssSelector(selectedElement) : '';
  const currentStyle = (selectedElement && suState.customStyles[currentSel]) || {};

  return (
    <div 
      id="su-floating-toolbar" 
      style={{ 
        transform: `translate(${position.x}px, ${position.y}px)`,
        touchAction: 'none'
      }}
      className="fixed top-0 left-0 z-[9999] max-w-sm w-full bg-zinc-950/95 border-2 border-amber-500/60 rounded-3xl p-4 shadow-2xl backdrop-blur-xl text-white space-y-3 cursor-move select-none animate-in fade-in"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
            <Sliders className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-black uppercase text-amber-400">Modo Super-Usuario</p>
            <p className="text-[10px] text-zinc-400">Arrastra desde cualquier área vacía</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="p-1.5 hover:bg-white/10 disabled:opacity-30 text-zinc-300 hover:text-white rounded-xl transition-colors"
            title="Deshacer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className="p-1.5 hover:bg-white/10 disabled:opacity-30 text-zinc-300 hover:text-white rounded-xl transition-colors"
            title="Rehacer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onReset}
            className="p-1.5 hover:bg-white/10 text-zinc-400 hover:text-white rounded-xl transition-colors"
            title="Restaurar cambios"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onToggle}
            className="px-2.5 py-1 bg-amber-500 text-black rounded-xl text-xs font-black hover:bg-amber-400 transition-colors"
          >
            Salir
          </button>
        </div>
      </div>

      {!selectedElement ? (
        <div className="space-y-2">
          <button
            onClick={() => setInspecting(!inspecting)}
            className={`w-full py-3 rounded-2xl font-black text-xs uppercase flex items-center justify-center gap-2 transition-all shadow-lg ${
              inspecting 
                ? 'bg-amber-500 text-black animate-pulse' 
                : 'bg-zinc-900 hover:bg-zinc-800 text-amber-400 border border-amber-500/30'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>{inspecting ? 'Haz clic en cualquier elemento...' : '🔍 Seleccionar Elemento'}</span>
          </button>
          <p className="text-[10px] text-zinc-400 text-center italic">
            Inspecciona para mover, redimensionar, editar texto o activar/desactivar iconos.
          </p>
        </div>
      ) : (
        <div className="space-y-3 bg-zinc-900/90 p-3.5 rounded-2xl border border-amber-500/30 text-xs">
          <div className="flex items-center justify-between border-b border-white/5 pb-2">
            <span className="font-bold text-amber-300 truncate max-w-[220px]">
              Elemento: <code className="bg-black/50 px-1.5 py-0.5 rounded text-[10px] text-amber-400">{selectedElement.tagName.toLowerCase()}</code>
            </span>
            <button onClick={() => setSelectedElement(null)} className="text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button>
          </div>

          {/* Action Buttons: Edit Text, Toggle Icon, Delete */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={() => {
                setCurrentEditText(selectedElement.textContent || '');
                setEditTextModalOpen(true);
              }}
              className="py-2 px-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-bold flex flex-col items-center justify-center gap-1 text-[11px]"
            >
              <Edit3 className="w-3.5 h-3.5 text-blue-400" />
              <span>Texto</span>
            </button>
            <button
              onClick={() => {
                const currentHidden = !!currentStyle.iconHidden;
                onUpdateStyle(currentSel, { iconHidden: !currentHidden });
              }}
              className={`py-2 px-2 rounded-xl font-bold flex flex-col items-center justify-center gap-1 text-[11px] border ${
                currentStyle.iconHidden
                  ? 'bg-red-500/20 border-red-500/30 text-red-300'
                  : 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{currentStyle.iconHidden ? 'Icono: Off' : 'Icono: On'}</span>
            </button>
            <button
              onClick={() => setDeleteConfirmOpen(true)}
              className="py-2 px-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-400 rounded-xl font-bold flex flex-col items-center justify-center gap-1 text-[11px]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Eliminar</span>
            </button>
          </div>

          {/* Move / Position Controls */}
          <div className="space-y-1.5 pt-1 border-t border-white/5">
            <span className="text-[10px] font-bold uppercase text-zinc-400 flex items-center gap-1">
              <Move className="w-3 h-3 text-amber-400" />
              Mover elemento (Posición X / Y)
            </span>
            <div className="grid grid-cols-4 gap-1">
              <button
                onClick={() => {
                  const tx = (currentStyle.translateX || 0) - 5;
                  onUpdateStyle(currentSel, { translateX: tx });
                }}
                className="py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs font-bold flex items-center justify-center gap-0.5"
              >
                <ArrowLeft className="w-3 h-3" /> Izq
              </button>
              <button
                onClick={() => {
                  const tx = (currentStyle.translateX || 0) + 5;
                  onUpdateStyle(currentSel, { translateX: tx });
                }}
                className="py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs font-bold flex items-center justify-center gap-0.5"
              >
                Der <ArrowRight className="w-3 h-3" />
              </button>
              <button
                onClick={() => {
                  const ty = (currentStyle.translateY || 0) - 5;
                  onUpdateStyle(currentSel, { translateY: ty });
                }}
                className="py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs font-bold flex items-center justify-center gap-0.5"
              >
                <ArrowUp className="w-3 h-3" /> Arriba
              </button>
              <button
                onClick={() => {
                  const ty = (currentStyle.translateY || 0) + 5;
                  onUpdateStyle(currentSel, { translateY: ty });
                }}
                className="py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs font-bold flex items-center justify-center gap-0.5"
              >
                Abajo <ArrowDown className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Resize Controls */}
          <div className="space-y-1.5 pt-1 border-t border-white/5">
            <span className="text-[10px] font-bold uppercase text-zinc-400 flex items-center gap-1">
              <Maximize2 className="w-3 h-3 text-emerald-400" />
              Modificar Tamaño
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[9px] text-zinc-400">Ancho (px)</label>
                <input
                  type="number"
                  value={parseInt(currentStyle.width || '0')}
                  onChange={(e) => onUpdateStyle(currentSel, { width: e.target.value ? `${e.target.value}px` : undefined })}
                  className="w-full bg-black/50 border border-white/10 rounded-lg p-1 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[9px] text-zinc-400">Alto (px)</label>
                <input
                  type="number"
                  value={parseInt(currentStyle.height || '0')}
                  onChange={(e) => onUpdateStyle(currentSel, { height: e.target.value ? `${e.target.value}px` : undefined })}
                  className="w-full bg-black/50 border border-white/10 rounded-lg p-1 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[9px] text-zinc-400">Tamaño Fuente</label>
                <select
                  value={currentStyle.fontSize || ''}
                  onChange={(e) => onUpdateStyle(currentSel, { fontSize: e.target.value || undefined })}
                  className="w-full bg-black/50 border border-white/10 rounded-lg p-1 text-xs text-white"
                >
                  <option value="">Por defecto</option>
                  <option value="10px">10px</option>
                  <option value="12px">12px</option>
                  <option value="14px">14px</option>
                  <option value="16px">16px</option>
                  <option value="18px">18px</option>
                  <option value="20px">20px</option>
                </select>
              </div>
              <div>
                <label className="text-[9px] text-zinc-400">Padding</label>
                <select
                  value={currentStyle.padding || ''}
                  onChange={(e) => onUpdateStyle(currentSel, { padding: e.target.value || undefined })}
                  className="w-full bg-black/50 border border-white/10 rounded-lg p-1 text-xs text-white"
                >
                  <option value="">Por defecto</option>
                  <option value="4px 8px">Compacto</option>
                  <option value="8px 14px">Normal</option>
                  <option value="12px 20px">Amplio</option>
                  <option value="16px 24px">Grande</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Text Modal */}
      {editTextModalOpen && selectedElement && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-amber-500/40 rounded-3xl p-6 max-w-sm w-full space-y-4">
            <h3 className="text-base font-black text-white">Editar Texto (Conserva Icono)</h3>
            <textarea
              value={currentEditText}
              onChange={(e) => setCurrentEditText(e.target.value)}
              className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-amber-500 h-24"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setEditTextModalOpen(false)}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-2.5 rounded-xl text-xs"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  const iconEls = selectedElement.querySelectorAll('svg, i, img');
                  const iconsHtml = Array.from(iconEls).map(el => el.outerHTML).join('');
                  selectedElement.innerHTML = `${iconsHtml} <span>${currentEditText}</span>`;
                  const sel = getCssSelector(selectedElement);
                  onUpdateText(sel, currentEditText);
                  setEditTextModalOpen(false);
                  setSelectedElement(null);
                }}
                className="flex-1 bg-amber-500 hover:bg-amber-400 text-black font-black py-2.5 rounded-xl text-xs"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmOpen && selectedElement && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-red-500/40 rounded-3xl p-6 max-w-sm w-full space-y-4 text-center">
            <div className="w-12 h-12 bg-red-500/10 text-red-500 rounded-2xl flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-white">¿Eliminar este elemento?</h3>
            <p className="text-xs text-zinc-400">
              ¿Estás seguro de que deseas eliminar este elemento de la aplicación? Desaparecerá de forma permanente.
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setDeleteConfirmOpen(false)}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-2.5 rounded-xl text-xs"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  const sel = getCssSelector(selectedElement);
                  onDeleteSelector(sel);
                  selectedElement.remove();
                  setDeleteConfirmOpen(false);
                  setSelectedElement(null);
                }}
                className="flex-1 bg-red-600 hover:bg-red-500 text-white font-black py-2.5 rounded-xl text-xs"
              >
                Sí, Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
