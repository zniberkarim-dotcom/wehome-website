# Caller check on `notify-lead`

`notify-lead` accepts the `x-webhook-secret` header only.

`generate-property-description` was removed (nothing calls it: the website's agent portal is deleted and the CRM does not use it).
Its deployed source is kept in `docs/archive/edge-functions/`. `enhance-property-photo` is not deployed; its source stays here for now
and accepts a signed-in user only. Merging changes nothing in production: the functions must be deployed.

## Deploy

1. Apply the CRM migration `notify_lead_secret`: it creates the secret in the
   database vault. Never copy the value out.
2. Deploy the function, keeping JWT verification on:

       supabase functions deploy notify-lead

3. If the `leads` database webhook is created, give it two headers:
   `Authorization` (project key, for the gateway) and `x-webhook-secret`.

## Verify

The call carries only the public key and an empty body, so it sends nothing and
costs nothing. It must answer `401`.

    curl -s -o /dev/null -w "%{http_code}\n" -X POST "$SUPABASE_URL/functions/v1/notify-lead" \
      -H "Authorization: Bearer $SUPABASE_ANON_KEY" -H "Content-Type: application/json" -d '{}'

## Rollback

Deploy the function again from the commit before this change.
