import { Match } from '../types';

export const createCalendarEvent = async (accessToken: string, calendarId: string, match: Match) => {
  const event = {
    summary: match.eventTitle || "Partido",
    description: `Lugar: ${match.location || "No especificado"}`,
    start: {
      dateTime: match.date, // Assuming match.date is ISO
    },
    end: {
      dateTime: new Date(new Date(match.date).getTime() + 60 * 60 * 1000).toISOString(), // 1 hour duration
    },
  };

  const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(event),
  });

  if (!response.ok) {
    throw new Error('Failed to create calendar event');
  }

  return response.json();
};
