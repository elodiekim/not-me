-- Settings' "Notifications" row was a dead tap (no screen behind it). This
-- adds the two preferences it's meant to control — no push infra yet (out of
-- scope, see CLAUDE.md), just local flags the app can check before showing
-- an in-app nudge (e.g. the Inbox feed, a future push integration). Defaults
-- true so existing users don't silently opt out of anything they already saw.
alter table public.profiles
  add column notify_mission_updates boolean not null default true,
  add column notify_reviews boolean not null default true;

-- Self-update already allowed by 0001's "Users can update their own profile"
-- policy (no column allowlist), and 0025's enforce_admin_profile_update_rules
-- trigger only denylists is_admin/hero_approved/hero_rating/hero_review_count/
-- is_active on the self-edit branch — these two columns pass through untouched.
