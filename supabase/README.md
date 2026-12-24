# KOMSI Music Library — Supabase

## Runtime architecture

- Static frontend: GitHub Pages.
- Browser client: Supabase JavaScript SDK **2.119.0** (pinned in `index.html` and `auth/confirm/index.html`).
- Supabase project: `dqbzjzsteuaraqfsatpb`.
- Main catalogue: `public.songs`.
- Member data: `public.user_favorites` and `public.user_playlists`.
- Public media: Storage buckets `audio` and `covers`.

The browser uses only the publishable key. Never add a `service_role` or secret key to this repository.

## Live database snapshot (checked 2026-12-24)

| Resource | Current state |
|---|---|
| `public.songs` | RLS enabled; public read; admin-only insert/update/delete; 5 rows |
| `public.user_favorites` | RLS enabled; authenticated users can manage only rows where `user_id = auth.uid()`; 4 rows |
| `public.user_playlists` | RLS enabled; authenticated users can select/insert/update/delete only their own rows; 2 rows |
| `audio` bucket | Public read; admin-only upload/delete; 100 MiB maximum; 5 objects |
| `covers` bucket | Public read; admin-only upload/delete; 10 MiB maximum; 5 objects |

Counts are a point-in-time snapshot and can change as members use the application.

## Data ownership and synchronization

- Songs and play counts are stored in Supabase, not browser storage.
- Member favorites are stored in `user_favorites`.
- Member playlists are stored in `user_playlists`; `song_ids` is a UUID array.
- Admin accounts can manage personal playlists but are not given member favorites.
- Do not reintroduce localStorage persistence for favorites or playlists; it creates device-specific copies that drift from Supabase.

## Security notes

- RLS is enabled on all three public tables.
- Storage upload/delete policies are restricted to the configured admin email claim. Public read is enabled for both media buckets.
- `increment_song_play_count(text)` is an intentionally public RPC used by anonymous and signed-in listeners. It is SECURITY DEFINER because public clients cannot update `songs.play_count` directly under the table's RLS policy. The current function uses an empty search_path and fully qualifies `public.songs`; it only increments the matching song's counter and returns no table data. The endpoint can still be called repeatedly to inflate play counts; consider server-side rate limiting if ranking integrity becomes important.
- **Open security-advisor item (2026-12-24):** leaked-password protection is disabled in Supabase Auth. Enable it in Authentication > Settings > Password Security.
- The security advisor flags the public `SECURITY DEFINER` RPC for both `anon` and `authenticated`. This is expected for anonymous play counting, but retain the narrow function body and monitor abuse.
- The performance advisor currently reports two unused indexes: `user_favorites_song_id_idx` and `user_playlists_user_updated_idx`. Do not drop them based on this warning alone; low traffic can make useful indexes appear unused.

## Schema change tracking

The hosted project reports these applied migrations:

- `20261113135541_harden_music_library_security_and_constraints`
- `20261113135708_optimize_music_library_admin_rls_policies`

The original SQL bodies for those historical migrations were not available from the hosted migration list during the earlier audit. Do not recreate or re-run them from guesses. Keep future schema changes in versioned SQL migration files and apply them deliberately.

## Local / CI checks

GitHub Actions runs `node --check app.js` on pushes and pull requests and verifies that the Supabase SDK version is pinned in both HTML entry points. A source-level selector audit on 2026-12-24 found no missing IDs: all 82 distinct JavaScript ID selectors exist in `index.html`. These checks do not replace browser testing of sign-in, favorites, playlists, upload, playback and email confirmation.
