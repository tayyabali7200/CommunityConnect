-- =============================================================================
-- CommunityConnect DEMO SEED DATA (DEMO USE ONLY — NOT A MIGRATION)
-- Run manually in the Supabase Dashboard -> SQL Editor as the project owner.
-- Safe to re-run: deletes previous rows whose body starts with '[demo] ' first.
-- Photos are NOT inserted (attach real photos through the app during your demo).
-- =============================================================================

do $$
declare
  -- >>> FILL IN THESE FOUR UUIDs BEFORE RUNNING <<<
  v_community_id uuid := '00000000-0000-0000-0000-000000000000';
  v_admin_id     uuid := '00000000-0000-0000-0000-000000000000';
  v_member1_id   uuid := '00000000-0000-0000-0000-000000000000';
  v_member2_id   uuid := '00000000-0000-0000-0000-000000000000';

  v_p1 uuid;  v_p2 uuid;  v_p3 uuid;  v_p4 uuid;
  v_p5 uuid;  v_p6 uuid;  v_p7 uuid;  v_p8 uuid;
  v_p9 uuid;  v_p10 uuid; v_p11 uuid; v_p12 uuid;
begin
  if v_community_id = '00000000-0000-0000-0000-000000000000'::uuid then
    raise exception 'Please fill in v_community_id, v_admin_id, v_member1_id, and v_member2_id at the top of supabase/demo_seed.sql before running.';
  end if;

  -- Remove any previously seeded demo posts (cascades to post_authors, votes, post_updates, notifications).
  delete from public.posts
  where community_id = v_community_id
    and body like '[demo] %';

  -- Insert 12 realistic posts across all 5 categories, named + anonymous, all 5 statuses.
  -- Scores start at 0 and are updated automatically by the votes_apply_delta trigger.
  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Low water pressure on Block B third floor since 6 AM today.', 'water_power', false, 'in_progress', 'high', now() - interval '2 days', null)
  returning id into v_p1;

  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Streetlight near the North Gate pedestrian walkway flickers off after 8 PM.', 'security', true, 'under_review', 'high', now() - interval '3 days', null)
  returning id into v_p2;

  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Overflowing recycling enclosure behind Building 4 after missed Tuesday pickup.', 'cleanliness', false, 'resolved', 'medium', now() - interval '5 days', now() - interval '4 days 18 hours')
  returning id into v_p3;

  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Pothole forming near the visitor parking exit ramp and speed bump.', 'infrastructure', false, 'pending', 'medium', now() - interval '14 hours', null)
  returning id into v_p4;

  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Noise complaint from late-night construction drills in Wing C past 11 PM.', 'general', true, 'under_review', 'low', now() - interval '1 day', null)
  returning id into v_p5;

  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Backup generator switchboard failed during the 10-minute power dip.', 'water_power', false, 'resolved', 'high', now() - interval '6 days', now() - interval '5 days 19 hours')
  returning id into v_p6;

  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Intercom buzzer at the South lobby door is stuck and will not unlock.', 'security', false, 'in_progress', 'medium', now() - interval '1 day 6 hours', null)
  returning id into v_p7;

  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Wet floor hazard near the ground-floor elevator with no warning sign.', 'cleanliness', true, 'resolved', 'high', now() - interval '4 days', now() - interval '3 days 22 hours')
  returning id into v_p8;

  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Loose handrail on the east stairwell between floors 2 and 3.', 'infrastructure', true, 'pending', null, now() - interval '6 hours', null)
  returning id into v_p9;

  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Request to add shaded seating benches near the children''s play area.', 'general', false, 'pending', null, now() - interval '2 days 4 hours', null)
  returning id into v_p10;

  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Duplicate report asking to repaint the yellow curb markings at Gate A.', 'infrastructure', false, 'rejected', null, now() - interval '7 days', null)
  returning id into v_p11;

  insert into public.posts (community_id, body, category, is_anonymous, status, urgency, created_at, resolved_at)
  values (v_community_id, '[demo] Stray dogs congregating near the dumpster enclosure late at night.', 'security', true, 'resolved', 'medium', now() - interval '8 days', now() - interval '6 days 12 hours')
  returning id into v_p12;

  -- Link authors in post_authors (kept separated from public.posts for anonymity).
  insert into public.post_authors (post_id, author_id) values
    (v_p1, v_member1_id), (v_p2, v_member2_id), (v_p3, v_member1_id), (v_p4, v_member2_id),
    (v_p5, v_member1_id), (v_p6, v_member2_id), (v_p7, v_member1_id), (v_p8, v_member2_id),
    (v_p9, v_member1_id), (v_p10, v_member2_id), (v_p11, v_member1_id), (v_p12, v_member2_id);

  -- Insert realistic votes (trigger maintains posts.score atomically).
  insert into public.votes (post_id, user_id, value) values
    (v_p1, v_admin_id, 1), (v_p1, v_member1_id, 1), (v_p1, v_member2_id, 1),
    (v_p2, v_member1_id, 1), (v_p2, v_member2_id, 1),
    (v_p3, v_admin_id, 1), (v_p3, v_member1_id, 1),
    (v_p4, v_member1_id, 1), (v_p4, v_member2_id, 1),
    (v_p5, v_member1_id, 1),
    (v_p6, v_admin_id, 1), (v_p6, v_member1_id, 1), (v_p6, v_member2_id, 1),
    (v_p7, v_member1_id, 1), (v_p7, v_member2_id, 1),
    (v_p8, v_admin_id, 1), (v_p8, v_member2_id, 1),
    (v_p9, v_member2_id, 1),
    (v_p10, v_member1_id, 1),
    (v_p11, v_member2_id, -1),
    (v_p12, v_admin_id, 1), (v_p12, v_member1_id, 1)
  on conflict (post_id, user_id) do nothing;

  -- Insert official admin updates with notes matching each post's current status.
  insert into public.post_updates (post_id, community_id, admin_id, new_status, note, created_at) values
    (v_p1, v_community_id, v_admin_id, 'under_review', 'Building engineer inspected the Block B booster valve.', now() - interval '1 day 12 hours'),
    (v_p1, v_community_id, v_admin_id, 'in_progress', 'Replacement pressure pump ordered; installation tomorrow morning.', now() - interval '12 hours'),
    (v_p2, v_community_id, v_admin_id, 'under_review', 'Electrician scheduled to inspect the North Gate lamp post wiring.', now() - interval '2 days'),
    (v_p3, v_community_id, v_admin_id, 'in_progress', 'Extra sanitation truck requested for Building 4.', now() - interval '4 days 22 hours'),
    (v_p3, v_community_id, v_admin_id, 'resolved', 'Recycling enclosure cleared and sanitized.', now() - interval '4 days 18 hours'),
    (v_p5, v_community_id, v_admin_id, 'under_review', 'Reminded contractor of the 9 PM quiet-hours policy.', now() - interval '18 hours'),
    (v_p6, v_community_id, v_admin_id, 'in_progress', 'Transfer relay diagnosed and replaced.', now() - interval '5 days 22 hours'),
    (v_p6, v_community_id, v_admin_id, 'resolved', 'Full generator load test passed with no interruptions.', now() - interval '5 days 19 hours'),
    (v_p7, v_community_id, v_admin_id, 'in_progress', 'Vendor servicing the South lobby intercom module.', now() - interval '16 hours'),
    (v_p8, v_community_id, v_admin_id, 'resolved', 'Area dried, sign placed, and leaky AC drain clamped.', now() - interval '3 days 22 hours'),
    (v_p11, v_community_id, v_admin_id, 'rejected', 'Duplicate of last week''s approved repainting schedule.', now() - interval '6 days'),
    (v_p12, v_community_id, v_admin_id, 'resolved', 'Perimeter gate latch repaired and municipal team notified.', now() - interval '6 days 12 hours');

  raise notice 'Demo seed complete: 12 posts inserted for community %.', v_community_id;
end $$;
