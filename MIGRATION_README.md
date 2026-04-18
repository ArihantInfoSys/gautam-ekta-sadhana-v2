# Gautam Ekta Sadhana — v2 (Supabase)

This is the Supabase-backed rewrite of the app. The v1 (Google Sheets)
deployment in `../gautam-ekta-sadhana/` stays untouched until cutover.

## Local setup (one-time)

```bash
cd gautam-ekta-sadhana-v2
npm install          # already done
```

## Supabase project setup (one-time)

1. Go to https://supabase.com/dashboard → **New project**
   - Name: `gautam-ekta-sadhana`
   - Region: `ap-south-1` (Mumbai)
   - Free tier
2. Once the project is ready, open **SQL Editor** and paste the contents of
   `supabase/migrations/0001_init.sql`. Click **Run**.
3. Open **Settings → API** and copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` `secret` key → `SUPABASE_SERVICE_ROLE_KEY` (keep safe!)

## Configure env vars

Copy `.env.local.example` → `.env.local` and fill in:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
GAS_URL=<v1 Apps Script URL — only needed for migration>
```

## Migrate data from Sheets (one-time)

1. Add to v1 Apps Script `Code.gs` `doGet` switch (see header comment of
   `scripts/migrate-from-sheets.ts` for exact snippets):
   ```js
   case 'exportAllMembers':    return jsonResponse({ success: true, data: exportMembers() });
   case 'exportAllAttendance': return jsonResponse({ success: true, data: exportAttendance() });
   ```
   Add the `exportMembers()` / `exportAttendance()` helpers to `Utils.gs`
   (code in the same header comment). Redeploy Apps Script.

2. Run the import:
   ```bash
   npx tsx scripts/migrate-from-sheets.ts
   ```

## Run locally

```bash
npm run dev -- --port 3001
# http://localhost:3001
```

## Deploy to Vercel testing URL

```bash
npx vercel --yes --name gautam-ekta-sadhana-v2
npx vercel env add NEXT_PUBLIC_SUPABASE_URL production
npx vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production
npx vercel --prod
# → https://gautam-ekta-sadhana-v2.vercel.app
```

## Cutover (when v2 is verified)

```bash
npx vercel alias set gautam-ekta-sadhana-v2.vercel.app gautam-ekta-sadhana.vercel.app
```

Instant rollback:
```bash
cd ../gautam-ekta-sadhana     # v1 folder
npx vercel alias set gautam-ekta-sadhana.vercel.app
```

## What changed vs v1

- `src/lib/api.ts` — full rewrite, Supabase calls; **same exported signatures**
- `src/lib/supabase.ts` — new, client singleton
- `src/hooks/useLiveCount.ts` — new, realtime attendance counter
- `src/components/AiMessage.tsx` — now uses `useLiveCount` + pulse during
  prayer window
- `src/app/admin/members/page.tsx` — new, CRUD for members
- `src/app/admin/attendance/page.tsx` — new, per-date attendee list + unmark
- `src/app/admin/import/page.tsx` — new, CSV bulk import
- `src/app/admin/page.tsx` — added 3 nav tiles for the new admin pages
- `supabase/migrations/0001_init.sql` — new, schema + RPC functions + RLS
- `scripts/migrate-from-sheets.ts` — new, one-time data import

All other components (`PrayerButton`, `LeaderboardTable`, `StatsCard`, pages,
auth, etc.) are unchanged because the API layer keeps the same signatures.

The `google-apps-script/` folder is kept in the repo for reference and as a
rollback fallback; it is no longer used by the v2 app.
