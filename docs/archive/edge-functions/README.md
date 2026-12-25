# Archived edge functions

## generate-property-description

- File: `generate-property-description.deployed-v5.ts` — the source exactly as deployed on the Supabase project
  (function id `2ef19622-94f8-4374-bc4b-c77e9013d7da`, version 5, `verify_jwt: true`, last updated 2026-12-12 per the function list;
  read with the Supabase API on 2026-12-25 before deletion).
- It differs from the repository copy (`supabase/functions/generate-property-description/index.ts`, removed in the same change)
  only in the header comment.
- What it did: generated a listing title, description and suggested features from a short brief with the Anthropic API, for the
  "Publier avec IA" wizard of the website's agent portal. Signed-in users only. Needed the `ANTHROPIC_API_KEY` secret.
- Why it was removed: the portal (`/portail-legacy`) was deleted, the CRM does not call it, and the project's function logs show
  no call in the last 24 hours.
- To restore: create `supabase/functions/generate-property-description/index.ts` from this file and run
  `supabase functions deploy generate-property-description`.
