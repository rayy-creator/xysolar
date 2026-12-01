# XY AI

Chat app responsive inspired by familiar AI chat interfaces. Uses the existing Supabase project for authentication and cloud chat storage, and a Vercel serverless route for private AI-provider requests.

## Required Vercel environment variables
- `BANSOS_API_KEY`: rotate the previously shared provider key and add the new key only in Vercel Environment Variables.
- `SUPABASE_URL`: `https://ristjtnrmiabshkcmshe.supabase.co`
- `SUPABASE_ANON_KEY`: the public publishable key from the Supabase project.

## Setup
1. In Supabase SQL Editor, run `supabase/migrations/0001_xyai.sql`.
2. In Supabase Authentication > Providers, enable Google and configure OAuth redirect URLs for the deployed domain.
3. In Supabase SQL Editor, run the admin role update at the bottom of the migration after the owner has registered and verified the email.
4. In Vercel, add the three environment variables above and redeploy.
5. Check that the model IDs are enabled on your provider. Model availability and exact IDs are controlled by the provider.

## Current scope
- Email/password signup and login, Google OAuth button.
- Supabase-backed account profiles, chat list, and messages.
- Model selector for the 12 requested model IDs.
- Protected server-side AI proxy; API key is never sent to the browser.
- Basic plan display and plan/quota settings seed data.
- Responsive sidebar, chat history, theme toggle, and mobile layout.

Image generation, paid subscription checkout, full admin CRUD for prices/roles, archive/rename controls, file uploads, and streaming are not active yet. Image quotas are configuration data only until an image-generation provider is selected and integrated. Never put passwords or service-role keys in source control.
