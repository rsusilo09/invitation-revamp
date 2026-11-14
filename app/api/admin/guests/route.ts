import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/adminAuth';
import { createServerSupabaseClient } from '@/lib/supabase';
import { nextEnvelopeNumber, normalizeWaNumber } from '@/lib/adminData';
import { parseInvitedBy } from '@/lib/invitedBy';
import { parseIsFamily } from '@/lib/guestCategory';
import { generateShortCode, generateToken } from '@/lib/guestCodes';

/**
 * POST  /api/admin/guests { name, waNumber?, invitedBy?, isFamily? } — add one invited
 *        guest (fresh token + short code, next envelope number below 900).
 * PATCH /api/admin/guests { id, name?, waNumber?, invitedBy?, isFamily? } — edit a guest.
 *        isFamily = family guest (may RSVP for up to 4 instead of 2).
 *        Name must be non-empty and unique; an empty waNumber clears it,
 *        an invalid one is rejected. The invitation link/token never changes.
 *
 * Envelope numbers are assigned by the server only (import / add / walk-in)
 * and are deliberately NOT editable here, so two guests can't end up sharing one.
 */
export async function POST(req: NextRequest) {
  const { denied } = await requireAdminApi('owner');
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name) return NextResponse.json({ ok: false, message: 'Nama wajib diisi' }, { status: 400 });

  const supabase = createServerSupabaseClient();
  let lastError = '';
  for (let attempt = 0; attempt < 5; attempt++) {
    const envelope = await nextEnvelopeNumber(supabase, false);
    const { data, error } = await supabase
      .from('guest_list')
      .insert({
        name,
        unique_token: generateToken(),
        short_code: generateShortCode(),
        envelope_number: envelope,
        wa_number: normalizeWaNumber(body?.waNumber),
        invited_by: parseInvitedBy(body?.invitedBy),
        is_family: parseIsFamily(body?.isFamily),
        is_walkin: false,
      })
      .select('id')
      .single();
    if (!error) return NextResponse.json({ ok: true, id: data.id, envelopeNumber: envelope });
    lastError = error.message;
    if (error.code !== '23505') break; // only retry on unique collisions
  }
  return NextResponse.json({ ok: false, message: lastError }, { status: 500 });
}

export async function PATCH(req: NextRequest) {
  const { denied } = await requireAdminApi('owner');
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const id = typeof body?.id === 'string' ? body.id : '';
  if (!id) return NextResponse.json({ ok: false, message: 'Invalid request' }, { status: 400 });

  const supabase = createServerSupabaseClient();
  const update: Record<string, unknown> = {};

  if ('name' in (body ?? {})) {
    const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
    if (!name) return NextResponse.json({ ok: false, message: 'Nama wajib diisi' }, { status: 400 });
    // Import skips names that already exist, so keep names unique (case-insensitive).
    const { data: same, error: dupErr } = await supabase
      .from('guest_list')
      .select('id, name')
      .ilike('name', name.replace(/[\\%_]/g, '\\$&'))
      .neq('id', id)
      .limit(1);
    if (dupErr) return NextResponse.json({ ok: false, message: dupErr.message }, { status: 500 });
    if (same && same.length > 0) {
      return NextResponse.json({ ok: false, message: `Nama “${same[0].name}” sudah ada di daftar tamu` }, { status: 409 });
    }
    update.name = name;
  }

  if ('waNumber' in (body ?? {})) {
    const raw = typeof body.waNumber === 'string' ? body.waNumber.trim() : body.waNumber;
    const wa = normalizeWaNumber(raw);
    if (raw && !wa) {
      return NextResponse.json({ ok: false, message: 'Nomor WhatsApp tidak valid' }, { status: 400 });
    }
    update.wa_number = wa; // empty → null (clears the number)
  }

  if ('invitedBy' in (body ?? {})) update.invited_by = parseInvitedBy(body.invitedBy);
  if ('isFamily' in (body ?? {})) update.is_family = parseIsFamily(body.isFamily);

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ ok: false, message: 'Tidak ada perubahan' }, { status: 400 });
  }

  const { error } = await supabase.from('guest_list').update(update).eq('id', id);
  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  return NextResponse.json({
    ok: true,
    ...('name' in update ? { name: update.name } : {}),
    ...('wa_number' in update ? { waNumber: update.wa_number } : {}),
    ...('is_family' in update ? { isFamily: update.is_family } : {}),
  });
}
