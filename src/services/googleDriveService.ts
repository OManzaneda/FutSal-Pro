import { getAccessToken, clearDriveToken } from '../lib/firebase';
import { isDevEnvironment } from '../lib/environment';

const DRIVE_API_URL = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3';
const DEFAULT_BACKUP_FOLDER_NAME = 'backup_FutSalApp';
const BACKUP_FILENAME = 'FutSalApp-Backup.json';
const OLD_BACKUP_FILENAME = 'FutSalApp-Backup.bak';

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
}

export const getOrCreateBackupFolder = async (
  customFolderName?: string,
  options?: { allowCreate?: boolean }
): Promise<string | null> => {
  const token = getAccessToken('drive');
  if (!token) {
    console.warn('Drive access token not available');
    return null;
  }

  const allowCreate = options?.allowCreate ?? !isDevEnvironment();
  const folderName = (customFolderName && customFolderName.trim()) || DEFAULT_BACKUP_FOLDER_NAME;
  const escapedFolderName = folderName.replace(/'/g, "\\'");

  try {
    console.log(`Checking for Drive folder: ${folderName}`);
    // Search for existing folder with the exact folder name configured in settings
    const searchRes = await fetch(
      `${DRIVE_API_URL}/files?q=mimeType='application/vnd.google-apps.folder' and trashed=false and name='${escapedFolderName}'&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime)`,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
    
    if (searchRes.status === 401) {
      clearDriveToken();
      throw new Error('TOKEN_EXPIRED');
    }

    if (!searchRes.ok) {
      const errorData = await searchRes.json().catch(() => ({}));
      console.error('Drive API Search Error:', searchRes.status, errorData);
      return null;
    }
    
    const searchData = await searchRes.json();

    if (searchData.files && searchData.files.length > 0) {
      // Find exact match first, or take the most recent matching folder
      const exactMatch = searchData.files.find((f: any) => f.name.toLowerCase() === folderName.toLowerCase());
      const selectedFolderId = exactMatch ? exactMatch.id : searchData.files[0].id;
      console.log(`Found Drive folder: ${selectedFolderId} (${exactMatch?.name || searchData.files[0].name})`);
      return selectedFolderId;
    }

    if (!allowCreate) {
      console.log(`Drive folder "${folderName}" not found (read-only/dev mode, skipping creation)`);
      return null;
    }

    console.log(`Drive folder "${folderName}" not found, creating new one...`);
    // Create new folder
    const createRes = await fetch(`${DRIVE_API_URL}/files`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder'
      })
    });

    if (createRes.status === 401) {
      clearDriveToken();
      throw new Error('TOKEN_EXPIRED');
    }

    if (!createRes.ok) {
      const errorData = await createRes.json().catch(() => ({}));
      console.error('Drive API Create Folder Error:', createRes.status, errorData);
      return null;
    }

    const createData = await createRes.json();
    console.log(`Successfully created Drive folder: ${createData.id}`);
    return createData.id;
  } catch (error: any) {
    if (error.message === 'TOKEN_EXPIRED') throw error;
    if (error.message === 'Failed to fetch' || error.message === 'Load failed') {
      console.warn('Google Drive access blocked by browser (likely iframe/CORS)');
      throw new Error('BROWSER_LIMITATION');
    }
    console.error('Error getting/creating Drive folder:', error);
    return null;
  }
};

export const saveAppStateToDrive = async (data: any, customFolderName?: string): Promise<boolean> => {
  if (isDevEnvironment()) {
    console.warn('saveAppStateToDrive: Blocked in development environment to protect public backups.');
    throw new Error('DEV_BACKUP_BLOCKED');
  }

  const token = getAccessToken('drive');
  if (!token) return false;

  if (!data) return false;
  const hasContent = (data.teams && data.teams.length > 0) ||
    (data.players && data.players.length > 0) ||
    (data.matches && data.matches.length > 0) ||
    (data.history && data.history.length > 0) ||
    (data.competitions && data.competitions.length > 0);

  if (!hasContent) {
    console.warn('saveAppStateToDrive: Aborting save of empty dataset to avoid overwriting backups.');
    return false;
  }

  try {
    const folderId = await getOrCreateBackupFolder(customFolderName);
    if (!folderId) return false;

    // 1. Find existing files
    const listRes = await fetch(
      `${DRIVE_API_URL}/files?q='${folderId}' in parents and (name='${BACKUP_FILENAME}' or name='${OLD_BACKUP_FILENAME}' or name contains 'FutSalApp') and trashed=false&fields=files(id,name)`,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );

    if (listRes.status === 401) {
      clearDriveToken();
      throw new Error('TOKEN_EXPIRED');
    }

    const listData = await listRes.json();
    const files: DriveFile[] = listData.files || [];
    
    const mainFile = files.find(f => f.name === BACKUP_FILENAME);
    const bakFile = files.find(f => f.name === OLD_BACKUP_FILENAME);

    // 2. Manage rotation (.json -> .bak) safely
    if (mainFile) {
      if (bakFile) {
        await fetch(`${DRIVE_API_URL}/files/${bakFile.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }).catch(() => {});
      }
      
      // Rename current .json to .bak
      await fetch(`${DRIVE_API_URL}/files/${mainFile.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name: OLD_BACKUP_FILENAME })
      }).catch(() => {});
    }

    // 3. Create new main backup file
    const metadata = {
      name: BACKUP_FILENAME,
      parents: [folderId],
      mimeType: 'application/json'
    };

    const formData = new FormData();
    formData.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    formData.append('file', new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));

    const res = await fetch(`${DRIVE_UPLOAD_URL}/files?uploadType=multipart`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData
    });

    if (res.status === 401) {
      clearDriveToken();
      throw new Error('TOKEN_EXPIRED');
    }

    return res.ok;
  } catch (error: any) {
    if (error.message === 'TOKEN_EXPIRED' || error.message === 'BROWSER_LIMITATION' || error.message === 'DEV_BACKUP_BLOCKED') {
      throw error;
    }
    if (error.message === 'Failed to fetch' || error.message === 'Load failed') {
      console.warn('Google Drive access blocked by browser (likely iframe/CORS)');
      throw new Error('BROWSER_LIMITATION');
    }
    console.error('Error saving to Drive:', error);
    return false;
  }
};

/**
 * Searches for the latest backup in the designated Drive folder.
 * Aggregates candidate backups (including .bak and prior backups) so no historical matches or competitions are omitted.
 */
export const getLatestBackupFromDrive = async (customFolderName?: string): Promise<any | null> => {
  const token = getAccessToken('drive');
  if (!token) return null;

  try {
    const folderId = await getOrCreateBackupFolder(customFolderName, { allowCreate: !isDevEnvironment() });
    if (!folderId) {
      console.warn('Designated backup folder could not be found or created');
      return null;
    }

    const listRes = await fetch(
      `${DRIVE_API_URL}/files?q='${folderId}' in parents and trashed=false&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime)`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (listRes.status === 401) {
      clearDriveToken();
      throw new Error('TOKEN_EXPIRED');
    }

    if (!listRes.ok) {
      const errorData = await listRes.json().catch(() => ({}));
      console.error('Drive API list files error in folder:', listRes.status, errorData);
      return null;
    }

    const listData = await listRes.json();
    const candidateFiles: { id: string; name: string; modifiedTime: string }[] = listData.files || [];

    if (candidateFiles.length === 0) {
      console.log('No backup files found in the designated Drive folder');
      return null;
    }

    // Sort candidate files: FutSalApp-Backup.json first, then .json, then others, ordered by modifiedTime
    candidateFiles.sort((a, b) => {
      if (a.name === BACKUP_FILENAME && b.name !== BACKUP_FILENAME) return -1;
      if (b.name === BACKUP_FILENAME && a.name !== BACKUP_FILENAME) return 1;
      if (a.name.endsWith('.json') && !b.name.endsWith('.json')) return -1;
      if (b.name.endsWith('.json') && !a.name.endsWith('.json')) return 1;
      return new Date(b.modifiedTime || 0).getTime() - new Date(a.modifiedTime || 0).getTime();
    });

    console.log(`Found ${candidateFiles.length} candidate backup files in Drive folder:`, candidateFiles.map(f => f.name));

    let primaryBackup: any = null;
    let primaryBackupModifiedTime: string | undefined = undefined;
    let primaryBackupFileName: string | undefined = undefined;
    const allCandidateBackups: any[] = [];

    // Try downloading top candidates (up to 5 files: main, bak, and any recent snapshots)
    for (const candidate of candidateFiles.slice(0, 5)) {
      try {
        const downloadRes = await fetch(`${DRIVE_API_URL}/files/${candidate.id}?alt=media`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (downloadRes.status === 401) {
          clearDriveToken();
          throw new Error('TOKEN_EXPIRED');
        }

        if (downloadRes.ok) {
          const jsonText = await downloadRes.text();
          try {
            const data = JSON.parse(jsonText);
            if (data && (typeof data === 'object')) {
              allCandidateBackups.push(data);
              if (!primaryBackup) {
                primaryBackup = data;
                primaryBackupModifiedTime = candidate.modifiedTime;
                primaryBackupFileName = candidate.name;
              }
            }
          } catch (jsonErr) {
            console.warn(`File ${candidate.name} is not valid JSON, skipping...`);
          }
        }
      } catch (dlErr: any) {
        if (dlErr.message === 'TOKEN_EXPIRED' || dlErr.message === 'BROWSER_LIMITATION') throw dlErr;
        console.warn(`Failed downloading ${candidate.name}:`, dlErr);
      }
    }

    if (!primaryBackup && allCandidateBackups.length === 0) return null;

    // Collect all deletedEntityIds across candidate backups
    const driveDeletedMatches = new Set<string>();
    const driveDeletedCompetitions = new Set<string>();
    const driveDeletedTeams = new Set<string>();
    const driveDeletedPlayers = new Set<string>();
    const driveDeletedFormations = new Set<string>();

    allCandidateBackups.forEach(b => {
      const del = b.deletedEntityIds || {};
      if (Array.isArray(del.matches)) del.matches.forEach((id: string) => driveDeletedMatches.add(id));
      if (Array.isArray(del.competitions)) del.competitions.forEach((id: string) => driveDeletedCompetitions.add(id));
      if (Array.isArray(del.teams)) del.teams.forEach((id: string) => driveDeletedTeams.add(id));
      if (Array.isArray(del.players)) del.players.forEach((id: string) => driveDeletedPlayers.add(id));
      if (Array.isArray(del.formations)) del.formations.forEach((id: string) => driveDeletedFormations.add(id));
    });

    // Aggregate matches, competitions, teams, players across all backups in the folder to guarantee zero lost matches
    const aggregatedMatchesMap = new Map<string, any>();
    const aggregatedCompetitionsMap = new Map<string, any>();
    const aggregatedTeamsMap = new Map<string, any>();
    const aggregatedPlayersMap = new Map<string, any>();
    const aggregatedFormationsMap = new Map<string, any>();

    // Process from oldest to newest so newer updates override older ones
    for (let i = allCandidateBackups.length - 1; i >= 0; i--) {
      const backup = allCandidateBackups[i];
      const bMatches = [
        ...(Array.isArray(backup.matches) ? backup.matches : []),
        ...(Array.isArray(backup.history) ? backup.history : [])
      ];
      bMatches.forEach((m: any) => {
        if (m && m.id && !driveDeletedMatches.has(m.id)) {
          const existing = aggregatedMatchesMap.get(m.id);
          if (!existing) {
            aggregatedMatchesMap.set(m.id, m);
          } else {
            // Keep the version that is FINISHED or has more events
            const existingEvents = existing.events?.length || 0;
            const newEvents = m.events?.length || 0;
            if (m.status === 'FINISHED' && existing.status !== 'FINISHED') {
              aggregatedMatchesMap.set(m.id, m);
            } else if (newEvents > existingEvents) {
              aggregatedMatchesMap.set(m.id, m);
            }
          }
        }
      });

      const bComps = Array.isArray(backup.competitions) ? backup.competitions : [];
      bComps.forEach((c: any) => {
        if (c && c.id && !driveDeletedCompetitions.has(c.id)) {
          aggregatedCompetitionsMap.set(c.id, { ...(aggregatedCompetitionsMap.get(c.id) || {}), ...c });
        }
      });

      const bTeams = Array.isArray(backup.teams) ? backup.teams : [];
      bTeams.forEach((t: any) => {
        if (t && t.id && !driveDeletedTeams.has(t.id)) {
          aggregatedTeamsMap.set(t.id, { ...(aggregatedTeamsMap.get(t.id) || {}), ...t });
        }
      });

      const bPlayers = Array.isArray(backup.players) ? backup.players : [];
      bPlayers.forEach((p: any) => {
        if (p && p.id && !driveDeletedPlayers.has(p.id)) {
          aggregatedPlayersMap.set(p.id, { ...(aggregatedPlayersMap.get(p.id) || {}), ...p });
        }
      });

      const bFormations = Array.isArray(backup.formations) ? backup.formations : [];
      bFormations.forEach((f: any) => {
        if (f && f.id && !driveDeletedFormations.has(f.id)) {
          aggregatedFormationsMap.set(f.id, f);
        }
      });
    }

    const mergedMatches = Array.from(aggregatedMatchesMap.values());
    const mergedCompetitions = Array.from(aggregatedCompetitionsMap.values());
    const mergedTeams = Array.from(aggregatedTeamsMap.values());
    const mergedPlayers = Array.from(aggregatedPlayersMap.values());
    const mergedFormations = Array.from(aggregatedFormationsMap.values());

    // For teams and players, prioritize primaryBackup's list if present to prevent resurrecting deleted or duplicate players from stale backups
    const finalPlayers = (Array.isArray(primaryBackup?.players) && primaryBackup.players.length > 0)
      ? primaryBackup.players
      : (mergedPlayers.length > 0 ? mergedPlayers : []);

    const finalTeams = (Array.isArray(primaryBackup?.teams) && primaryBackup.teams.length > 0)
      ? primaryBackup.teams
      : (mergedTeams.length > 0 ? mergedTeams : []);

    return {
      ...(primaryBackup || {}),
      _driveModifiedTime: primaryBackupModifiedTime || (candidateFiles[0]?.modifiedTime),
      _driveFileName: primaryBackupFileName || candidateFiles[0]?.name,
      teams: finalTeams,
      players: finalPlayers,
      matches: mergedMatches.length > 0 ? mergedMatches : (primaryBackup?.matches || []),
      history: mergedMatches.length > 0 ? mergedMatches : (primaryBackup?.history || []),
      competitions: mergedCompetitions.length > 0 ? mergedCompetitions : (primaryBackup?.competitions || []),
      formations: mergedFormations.length > 0 ? mergedFormations : (primaryBackup?.formations || []),
      deletedEntityIds: {
        matches: Array.from(driveDeletedMatches),
        competitions: Array.from(driveDeletedCompetitions),
        teams: Array.from(driveDeletedTeams),
        players: Array.from(driveDeletedPlayers),
        formations: Array.from(driveDeletedFormations)
      }
    };
  } catch (error: any) {
    if (error.message === 'TOKEN_EXPIRED' || error.message === 'BROWSER_LIMITATION') {
      throw error;
    }
    if (error.message === 'Failed to fetch' || error.message === 'Load failed') {
      console.warn('Google Drive access blocked by browser (likely iframe/CORS)');
      throw new Error('BROWSER_LIMITATION');
    }
    console.error('Error loading from Drive folder:', error);
    return null;
  }
};

export const listBackupFiles = async (customFolderName?: string): Promise<{ id: string, name: string, modifiedTime: string }[]> => {
  const token = getAccessToken('drive');
  if (!token) return [];

  try {
    const folderId = await getOrCreateBackupFolder(customFolderName, { allowCreate: !isDevEnvironment() });
    if (!folderId) return [];

    const res = await fetch(
      `${DRIVE_API_URL}/files?q='${folderId}' in parents and trashed=false&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime)`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (res.status === 401) {
      clearDriveToken();
      throw new Error('TOKEN_EXPIRED');
    }

    if (!res.ok) {
      return [];
    }

    const data = await res.json();
    const files: { id: string; name: string; modifiedTime: string }[] = data.files || [];
    files.sort((a, b) => new Date(b.modifiedTime || 0).getTime() - new Date(a.modifiedTime || 0).getTime());
    return files;
  } catch (error: any) {
    if (error.message === 'TOKEN_EXPIRED' || error.message === 'BROWSER_LIMITATION') {
      throw error;
    }
    if (error.message === 'Failed to fetch' || error.message === 'Load failed') {
      console.warn('Google Drive access blocked by browser (likely iframe/CORS)');
      throw new Error('BROWSER_LIMITATION');
    }
    console.error('Error listing Drive folder files:', error);
    return [];
  }
};

export const downloadFileFromDrive = async (fileId: string): Promise<any | null> => {
  const token = getAccessToken('drive');
  if (!token) return null;

  try {
    const res = await fetch(`${DRIVE_API_URL}/files/${fileId}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.status === 401) {
      clearDriveToken();
      throw new Error('TOKEN_EXPIRED');
    }
    if (!res.ok) return null;
    return await res.json();
  } catch (error: any) {
    if (error.message === 'TOKEN_EXPIRED' || error.message === 'BROWSER_LIMITATION') throw error;
    if (error.message === 'Failed to fetch' || error.message === 'Load failed') {
      console.warn('Google Drive access blocked by browser (likely iframe/CORS)');
      throw new Error('BROWSER_LIMITATION');
    }
    console.error('Error downloading Drive file content:', error);
    return null;
  }
};

