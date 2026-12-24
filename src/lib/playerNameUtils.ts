export type AvatarDisplayMode = 'firstName' | 'firstSurname' | 'fullName' | 'alias';

/**
 * Returns formatted avatar text based on player object and display mode.
 * Mode options:
 * - 'firstName': First Name only (e.g., "SANTOS", "POL")
 * - 'firstSurname': First Surname only (e.g., "PALADINES", "BOBER")
 * - 'fullName': First Name + First Surname (e.g., "SANTOS PALADINES", "POL BOBER")
 * - 'alias': Custom alias if present, else falls back to fullName
 */
export function getAvatarText(
  player?: { name?: string; alias?: string },
  mode: AvatarDisplayMode = 'fullName'
): string {
  if (!player) return '';
  const fullName = player.name || '';
  
  if (mode === 'alias' && player.alias && player.alias.trim()) {
    return player.alias.trim().toUpperCase();
  }

  if (!fullName.trim()) return '';
  const clean = fullName.trim();

  let firstName = '';
  let firstSurname = '';

  // FCF format: "PALADINES CALDERON, SANTOS ALEJANDRO" or "BOBER BONAMAISON, POL"
  if (clean.includes(',')) {
    const parts = clean.split(',');
    const surnames = parts[0].trim().split(/\s+/);
    const names = parts[1].trim().split(/\s+/);
    firstName = names[0] || '';
    firstSurname = surnames[0] || '';
  } else {
    // Standard format: "Pol Bober Bonamaison" or "Santos Alejandro Paladines Calderon"
    const tokens = clean.split(/\s+/);
    firstName = tokens[0] || '';
    firstSurname = tokens.length > 1 ? tokens[1] : '';
  }

  if (mode === 'firstName') {
    return (firstName || firstSurname || clean).toUpperCase();
  }
  if (mode === 'firstSurname') {
    return (firstSurname || firstName || clean).toUpperCase();
  }
  if (mode === 'alias') {
    return (player.alias || firstName || firstSurname || clean).toUpperCase();
  }

  // 'fullName' mode (Name + First Surname)
  if (firstName && firstSurname) {
    return `${firstName} ${firstSurname}`.toUpperCase();
  }
  return (firstName || firstSurname || clean).toUpperCase();
}

export function formatPlayerNameWithSurname(fullName?: string): string {
  return getAvatarText({ name: fullName }, 'fullName');
}
