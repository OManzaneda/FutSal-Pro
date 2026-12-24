export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'futsal_theme_mode';

export const getStoredThemeMode = (): ThemeMode => {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {}
  return 'dark';
};

export const applyThemeMode = (mode: ThemeMode) => {
  try {
    const root = document.documentElement;
    const body = document.body;

    if (mode === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
      root.setAttribute('data-theme', 'light');
      body.classList.remove('dark');
      body.classList.add('light');
      body.setAttribute('data-theme', 'light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
      body.classList.remove('light');
      body.classList.add('dark');
      body.setAttribute('data-theme', 'dark');
    }

    // Update meta theme-color for browser address bar
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', mode === 'light' ? '#f4f4f5' : '#09090b');
    }

    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch (e) {
    console.error('Error applying theme mode:', e);
  }
};
