
import { localDataService } from './services/localDataService';
import { getLiveTeamName, Team, getClubShortAlias } from './types';

export const normalizeAllTeamAliases = async (clubProfile?: any) => {
  const teams = await localDataService.getAll<Team>('teams');
  if (!Array.isArray(teams)) return;

  let updateCount = 0;
  for (const team of teams) {
    // We want the PERSISTENT alias to be the Club Short Name (e.g., "EFS Ripoll")
    // This allows getLiveTeamName to return it as priority #1 in the scoreboard.
    let calculatedAlias = '';
    if (!team.isRival && clubProfile) {
      calculatedAlias = getClubShortAlias(clubProfile);
    } else {
      calculatedAlias = getClubShortAlias({ name: team.name || '', city: team.city });
    }
    
    // Update if current alias is empty OR if it's identical to the full name (default slop) OR if it contains 'escola'
    const currentAlias = (team.alias || '').trim().toLowerCase();
    const needsUpdate = !team.alias || 
                        currentAlias === (team.name || '').trim().toLowerCase() || 
                        currentAlias.includes('escola');

    if (needsUpdate) {
       if (calculatedAlias && calculatedAlias !== team.alias) {
         const updatedTeam = { ...team, alias: calculatedAlias };
         await localDataService.save('teams', team.id, updatedTeam);
         updateCount++;
       }
    }
  }
  console.log(`Normalized ${updateCount} team aliases to club short names.`);
};
