import { get, set } from 'idb-keyval';
import { Match, AppState } from '../types';

const DIR_HANDLE_KEY = 'futsal_backup_dir_handle';
const FILE_HANDLE_KEY = 'futsal_backup_file_handle';
const BACKUP_FILENAME = 'futsal_backup.json';

export function isFileSystemApiSupported(): boolean {
  return 'showSaveFilePicker' in window && 'showDirectoryPicker' in window;
}

export async function selectBackupFile(): Promise<boolean> {
  try {
    if (!('showSaveFilePicker' in window)) {
      console.warn('File Picker API not supported in this browser/environment');
      return false;
    }
    const handle = await (window as any).showSaveFilePicker({
      suggestedName: BACKUP_FILENAME,
      types: [{
        description: 'JSON File',
        accept: { 'application/json': ['.json'] },
      }],
    });
    await set(FILE_HANDLE_KEY, handle);
    return true;
  } catch (error: any) {
    if (error.name === 'AbortError') {
      console.log('User cancelled file selection');
    } else if (error.name === 'SecurityError') {
      console.error('Security error: File picker might be blocked in this environment (e.g. iframe). Try opening the app in a new tab.');
    } else {
      console.error('Error selecting file:', error);
    }
    return false;
  }
}

export async function selectImportFile(): Promise<AppState | null> {
  try {
    if (!('showOpenFilePicker' in window)) {
      console.warn('File Picker API not supported');
      return null;
    }
    const [handle] = await (window as any).showOpenFilePicker({
      types: [{
        description: 'JSON File',
        accept: { 'application/json': ['.json'] },
      }],
      multiple: false
    });
    const file = await handle.getFile();
    const text = await file.text();
    const parsed = JSON.parse(text);
    return { ...parsed, _fileName: file.name } as AppState;
  } catch (error: any) {
    if (error.name === 'AbortError') {
      console.log('User cancelled file selection');
    } else {
      console.error('Error selecting file:', error);
    }
    return null;
  }
}

export async function selectBackupFolder(): Promise<boolean> {
  try {
    if (!('showDirectoryPicker' in window)) {
      console.warn('Directory Picker API not supported');
      return false;
    }
    const handle = await (window as any).showDirectoryPicker();
    await set(DIR_HANDLE_KEY, handle);
    return true;
  } catch (error: any) {
    if (error.name === 'AbortError') {
      console.log('User cancelled directory selection');
    } else if (error.name === 'SecurityError') {
      console.error('Security error: Directory picker might be blocked in this environment (e.g. iframe)');
    } else {
      console.error('Error selecting directory:', error);
    }
    return false;
  }
}

export async function hasBackupFolder(): Promise<boolean> {
  const dirHandle = await get(DIR_HANDLE_KEY);
  const fileHandle = await get(FILE_HANDLE_KEY);
  return !!dirHandle || !!fileHandle;
}

export async function saveAppStateToLocal(state: AppState): Promise<boolean> {
  try {
    const fileHandle = await get(FILE_HANDLE_KEY);
    const dirHandle = await get(DIR_HANDLE_KEY);

    if (fileHandle) {
      // Verify permission for file handle
      if (await fileHandle.queryPermission({ mode: 'readwrite' }) !== 'granted') {
        console.warn('Permission to write to file was not granted.');
        return false;
      }
      const writable = await fileHandle.createWritable();
      const content = JSON.stringify(state, null, 2);
      await writable.write(content);
      await writable.close();
      console.log(`App state saved to local file handle`);
      return true;
    }

    if (dirHandle) {
      // Verify permission for directory handle
      if (await dirHandle.queryPermission({ mode: 'readwrite' }) !== 'granted') {
        console.warn('Permission to write to directory was not granted.');
        return false;
      }
      
      const currentUser = state.user;
      const userPart = currentUser ? `-${currentUser.replace(/\s+/g, '_')}` : '';
      const dateStr = new Date().toISOString().split('T')[0];
      const fileName = `FutSalApp${userPart}-${dateStr}.json`;

      const backupFileHandle = await dirHandle.getFileHandle(fileName, { create: true });
      const writable = await backupFileHandle.createWritable();
      
      const content = JSON.stringify(state, null, 2);
      await writable.write(content);
      await writable.close();
      console.log(`App state saved to local directory: ${fileName}`);
      return true;
    }

    return false;
  } catch (error) {
    console.error('Error saving app state to local:', error);
    return false;
  }
}

export async function loadAppStateFromLocal(currentUser?: string): Promise<AppState | null> {
  try {
    const fileHandle = await get(FILE_HANDLE_KEY);
    const dirHandle = await get(DIR_HANDLE_KEY);

    if (fileHandle) {
      if (await fileHandle.queryPermission({ mode: 'read' }) !== 'granted') {
        return null;
      }
      const file = await fileHandle.getFile();
      const text = await file.text();
      return JSON.parse(text) as AppState;
    }

    if (dirHandle) {
      if (await dirHandle.queryPermission({ mode: 'read' }) !== 'granted') {
        return null;
      }
      
      let newestFileHandle = null;
      let newestTime = 0;
      
      const userPart = currentUser ? `-${currentUser.replace(/\s+/g, '_')}` : '';
      
      for await (const entry of (dirHandle as any).values()) {
        if (entry.kind === 'file' && entry.name.endsWith('.json')) {
          if (currentUser) {
            const expectedPrefix = `FutSalApp${userPart}`;
            if (!entry.name.startsWith(expectedPrefix)) continue;
          } else {
            if (!entry.name.startsWith('FutSalApp')) continue;
          }
          
          const file = await entry.getFile();
          if (file.lastModified > newestTime) {
            newestTime = file.lastModified;
            newestFileHandle = entry;
          }
        }
      }
      
      if (!newestFileHandle) {
        try {
          newestFileHandle = await dirHandle.getFileHandle(BACKUP_FILENAME);
        } catch(e) {
          return null;
        }
      }

      if (newestFileHandle) {
        const file = await (newestFileHandle as any).getFile();
        const text = await file.text();
        return JSON.parse(text) as AppState;
      }
    }

    return null;
  } catch (error) {
    console.error('Error loading app state from local:', error);
    return null;
  }
}

export function downloadAppStateAsJson(state: AppState) {
  const content = JSON.stringify(state, null, 2);
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `futsal_export_${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importAppState(file: File): Promise<AppState | null> {
  try {
    const text = await file.text();
    return JSON.parse(text) as AppState;
  } catch (error) {
    console.error('Error importing app state:', error);
    return null;
  }
}

export async function saveMatchToLocal(match: Match): Promise<void> {
  try {
    const handle = await get(DIR_HANDLE_KEY);
    if (!handle) return;

    // Verify permission
    if (await handle.queryPermission({ mode: 'readwrite' }) !== 'granted') {
      console.warn('Permission to write to directory was not granted.');
      return;
    }

    const dateStr = match.date ? match.date.split('T')[0] : new Date().toISOString().split('T')[0];
    const fileName = `match_${match.id}_${dateStr}.json`;
    const fileHandle = await handle.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    
    const content = JSON.stringify(match, null, 2);
    await writable.write(content);
    await writable.close();
    console.log(`Match saved to local: ${fileName}`);
  } catch (error) {
    console.error('Error saving match to local:', error);
  }
}
