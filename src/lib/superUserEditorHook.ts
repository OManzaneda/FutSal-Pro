import { useState, useEffect } from 'react';

export interface SUEditorState {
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

  useEffect(() => {
    const deletedSelectors = suState?.deletedSelectors || [];
    const customStyles = suState?.customStyles || {};
    if (deletedSelectors.length === 0 && Object.keys(customStyles).length === 0) {
      const existingEl = document.getElementById('su-dynamic-styles');
      if (existingEl) existingEl.textContent = '';
      return;
    }

    let styleEl = document.getElementById('su-dynamic-styles');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'su-dynamic-styles';
      document.head.appendChild(styleEl);
    }

    let css = deletedSelectors.map(sel => `${sel} { display: none !important; }`).join('\n');
    Object.entries(customStyles).forEach(([sel, st]: [string, any]) => {
      const rules: string[] = [];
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
