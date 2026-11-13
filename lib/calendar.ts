import { WEDDING_DATA } from './constants';

/**
 * "Add to calendar" helpers for guests who RSVP'd 'hadir'.
 * - Google Calendar: a prefilled event-template URL (opens the Google
 *   Calendar app/site).
 * - Apple Calendar / Outlook / others: an .ics file served by
 *   GET /api/calendar (iOS Safari offers "Add to Calendar" directly when a
 *   URL returns text/calendar, which a client-side Blob download does not).
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** UTC timestamp in iCalendar basic format, e.g. 20261219T070000Z */
function toIcsUtc(d: Date): string {
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

export function getEventDetails() {
  const start = new Date(WEDDING_DATA.date);
  const end = new Date(start.getTime() + WEDDING_DATA.durationMinutes * 60_000);
  const { groom, bride } = WEDDING_DATA.couple;
  const title = `Holy Matrimony of ${groom} & ${bride}`;
  const location = `${WEDDING_DATA.venue.name}, ${WEDDING_DATA.venue.address}`;
  const description =
    `We joyfully invite you to the holy matrimony of ${groom} & ${bride}. ` +
    `Please bring your check-in QR code from the invitation. ` +
    `Dress code: ${WEDDING_DATA.dressCode.colors.join(', ')}. ` +
    `Map: ${WEDDING_DATA.venue.mapsUrl} ${WEDDING_DATA.hashtag}`;
  return { start, end, title, location, description };
}

export function buildGoogleCalendarUrl(): string {
  const { start, end, title, location, description } = getEventDetails();
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${toIcsUtc(start)}/${toIcsUtc(end)}`,
    details: description,
    location,
    ctz: 'Asia/Jakarta',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Escape text per RFC 5545 §3.3.11 */
function esc(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Fold lines longer than 75 octets (RFC 5545 §3.1). */
function fold(line: string): string {
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = new TextEncoder().encode(ch).length;
    if (bytes + b > 75) {
      out.push(cur);
      cur = ' ' + ch;
      bytes = 1 + b;
    } else {
      cur += ch;
      bytes += b;
    }
  }
  out.push(cur);
  return out.join('\r\n');
}

export function buildIcs(): string {
  const { start, end, title, location, description } = getEventDetails();
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Reunited//Wedding Invitation//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:wedding-${toIcsUtc(start)}@reunited`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${esc(title)}`,
    `LOCATION:${esc(location)}`,
    `DESCRIPTION:${esc(description)}`,
    `URL:${WEDDING_DATA.venue.mapsUrl}`,
    // Reminders: 1 day before and 2 hours before.
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(title)}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(title)}`,
    'TRIGGER:-PT2H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}
