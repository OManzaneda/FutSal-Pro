import { Match, Team, getTeamDisplayName } from '../types.ts';
import { normalizeMatchDate } from './utils.ts';

export interface GoogleCalendarItem {
  id: string;
  summary: string;
  description?: string;
  primary?: boolean;
  backgroundColor?: string;
}

export interface GoogleCalendarEvent {
  id?: string;
  summary: string;
  description?: string;
  location?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  htmlLink?: string;
  status?: string;
  reminders?: {
    useDefault: boolean;
    overrides?: Array<{ method: 'popup' | 'email'; minutes: number }>;
  };
}

/**
 * Fetch the list of calendars available to the user
 */
export async function listUserCalendars(accessToken: string): Promise<GoogleCalendarItem[]> {
  const response = await fetch('https://www.googleapis.com/calendar/v3/users/me/calendarList', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Error al listar calendarios (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return (data.items || []).map((item: any) => ({
    id: item.id,
    summary: item.summary,
    description: item.description,
    primary: Boolean(item.primary),
    backgroundColor: item.backgroundColor,
  }));
}

/**
 * Create a new secondary calendar (e.g. "Futsal Coach - Partidos")
 */
export async function createTeamCalendar(
  accessToken: string,
  summary: string,
  description?: string
): Promise<GoogleCalendarItem> {
  const response = await fetch('https://www.googleapis.com/calendar/v3/calendars', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary,
      description: description || 'Calendario oficial de partidos y eventos del equipo creado desde Futsal Coach',
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid',
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Error al crear calendario (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return {
    id: data.id,
    summary: data.summary,
    description: data.description,
    primary: false,
  };
}

/**
 * Create an event in the specified calendar
 */
export async function createCalendarEvent(
  accessToken: string,
  calendarId: string,
  event: GoogleCalendarEvent
): Promise<GoogleCalendarEvent> {
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(event),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Error al crear evento en Google Calendar (${response.status}): ${errorText}`);
  }

  return await response.json();
}

/**
 * Update an existing event in the specified calendar
 */
export async function updateCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
  event: GoogleCalendarEvent
): Promise<GoogleCalendarEvent> {
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(event),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Error al actualizar evento (${response.status}): ${errorText}`);
  }

  return await response.json();
}

/**
 * Delete an event from the specified calendar
 */
export async function deleteCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string
): Promise<void> {
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok && response.status !== 404) {
    const errorText = await response.text();
    throw new Error(`Error al eliminar evento (${response.status}): ${errorText}`);
  }
}

/**
 * Fetch events from a calendar
 */
export async function listCalendarEvents(
  accessToken: string,
  calendarId: string,
  timeMin?: string,
  timeMax?: string
): Promise<GoogleCalendarEvent[]> {
  let url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?singleEvents=true`;
  if (timeMin) url += `&timeMin=${encodeURIComponent(timeMin)}`;
  if (timeMax) url += `&timeMax=${encodeURIComponent(timeMax)}`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Error al listar eventos (${response.status})`);
  }

  const data = await response.json();
  return data.items || [];
}

/**
 * Format a match into a Google Calendar event payload
 */
export function buildMatchCalendarEvent(
  match: Match,
  teams: Team[],
  competitionName?: string
): GoogleCalendarEvent {
  const matchAId = String(match.teamAId || '').toLowerCase();
  const matchBId = String(match.teamBId || '').toLowerCase();

  const teamA = teams.find(t => 
    t.id.toLowerCase() === matchAId || 
    (t.fcfTeamId && String(t.fcfTeamId).toLowerCase() === matchAId) ||
    (t.codequipo && String(t.codequipo).toLowerCase() === matchAId) ||
    ((t as any).fcfTeamCode && String((t as any).fcfTeamCode).toLowerCase() === matchAId)
  );
  const teamB = teams.find(t => 
    t.id.toLowerCase() === matchBId || 
    (t.fcfTeamId && String(t.fcfTeamId).toLowerCase() === matchBId) ||
    (t.codequipo && String(t.codequipo).toLowerCase() === matchBId) ||
    ((t as any).fcfTeamCode && String((t as any).fcfTeamCode).toLowerCase() === matchBId)
  );

  const teamAName = getTeamDisplayName(teamA) || teamA?.name || (match as any).teamAName || (match as any).homeTeamName || (match as any).homeTeam || 'Equipo Local';
  const teamBName = getTeamDisplayName(teamB) || teamB?.name || (match as any).teamBName || (match as any).awayTeamName || (match as any).awayTeam || 'Equipo Visitante';

  const title = `⚽ Partido: ${teamAName} vs ${teamBName}`;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid';

  // Format date and time safely
  const rawDate = match.date || (match.startTime ? new Date(match.startTime).toISOString() : '');
  const matchDate = rawDate ? normalizeMatchDate(rawDate, true) : normalizeMatchDate(new Date().toISOString(), true);
  
  let matchTime = match.time || '18:00';
  if (!match.time && match.startTime) {
    const d = new Date(match.startTime);
    if (!isNaN(d.getTime())) {
      matchTime = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }

  let descriptionLines = [
    `🏆 Competición: ${competitionName || 'Oficial / Amistoso'}`,
    `⚔️ Enfrentamiento: ${teamAName} vs ${teamBName}`,
    `📅 Jornada: ${match.eventTitle || 'Jornada oficial'}`,
    match.location ? `📍 Campo / Sede: ${match.location}` : '',
    match.status === 'FINISHED' ? `🏁 Resultado: ${match.scoreA ?? 0} - ${match.scoreB ?? 0}` : '⏳ Estado: Programado / Pendiente',
    match.notes ? `📝 Notas: ${match.notes}` : '',
    `\nSincronizado automáticamente desde FutSal Coach.`
  ].filter(Boolean).join('\n');

  // Extract hours and minutes safely
  const timeMatch = matchTime.match(/(\d{1,2}):(\d{2})/);
  const hours = timeMatch ? parseInt(timeMatch[1], 10) : 18;
  const minutes = timeMatch ? parseInt(timeMatch[2], 10) : 0;

  let startDateTime = new Date(`${matchDate}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`);
  if (isNaN(startDateTime.getTime())) {
    startDateTime = new Date();
  }
  
  // Default match duration is 90 mins (including warm-up + halves)
  const endDateTime = new Date(startDateTime.getTime() + 90 * 60 * 1000);

  return {
    summary: title,
    description: descriptionLines,
    location: match.location || '',
    start: {
      dateTime: startDateTime.toISOString(),
      timeZone,
    },
    end: {
      dateTime: endDateTime.toISOString(),
      timeZone,
    },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 120 }, // 2 hours before
        { method: 'popup', minutes: 1440 }, // 24 hours before
      ]
    }
  };
}
