-- Guest category: family guests may RSVP for up to 4 people (others: 2).
-- Run in the Supabase SQL editor.
alter table guest_list
  add column if not exists is_family boolean not null default false;
