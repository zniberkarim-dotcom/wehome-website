# Caller checks on `generate-property-description` and `notify-lead`

`generate-property-description` accepts a signed-in user only. `notify-lead`
accepts the `x-webhook-secret` header only.
`enhance-property-photo` is not deployed; it accepts a signed-in user only. Merging changes nothing in
production: the functions must be deployed.

## Deploy

1. Apply the CRM migration `notify_lead_secret`: it creates the secret in the
   database vault. Never copy the value out.
2. Deploy both functions, keeping JWT verification on:

       supabase functions deploy generate-property-description
       supabase functions deploy notify-lead

3. If the `leads` database webhook is created, give it two headers:
   `Authorization` (project key, for the gateway) and `x-webhook-secret`.

## Verify

Both calls carry only the public key and an empty body, so they send nothing and
cost nothing. Each must answer `401`.

    curl -s -o /dev/null -w "%{http_code}\n" -X POST "$SUPABASE_URL/functions/v1/notify-lead" \
      -H "Authorization: Bearer $SUPABASE_ANON_KEY" -H "Content-Type: application/json" -d '{}'
    curl -s -o /dev/null -w "%{http_code}\n" -X POST "$SUPABASE_URL/functions/v1/generate-property-description" \
      -H "Authorization: Bearer $SUPABASE_ANON_KEY" -H "Content-Type: application/json" -d '{}'

Then, signed in to the agent portal, generate one description: it must work.

## Rollback

Deploy the two functions again from the commit before this change.
