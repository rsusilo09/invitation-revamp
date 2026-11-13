import { buildIcs } from '@/lib/calendar';

/**
 * GET /api/calendar
 * Returns the wedding as an .ics event (Apple Calendar, Outlook, etc.).
 * Same event for every guest, so no token needed.
 */
export async function GET() {
  return new Response(buildIcs(), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="reinaldo-eunike-wedding.ics"',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
