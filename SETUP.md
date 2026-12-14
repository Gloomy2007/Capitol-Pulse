# Capitol Pulse: Supabase sign-in setup

The responsive sign-in page and its server function are ready. The page asks for a username and password only. This copy of the site is not connected to a Supabase project yet, so sign-in will show a setup message until you add the public project settings and deploy the function.

## Connect a Supabase project

[Open the Supabase dashboard](https://supabase.com/dashboard/projects) to create or choose a project.

1. Create or choose a Supabase project and enable the Email password provider under **Authentication → Sign In / Providers**. Users will not enter an email in Capitol Pulse.
2. Open `supabase-config.js` and fill in the project URL and **publishable key** from **Project Settings → API Keys**:

   ```js
   window.CAPITOL_PULSE_SUPABASE = {
     url: "https://your-project-ref.supabase.co",
     publishableKey: "sb_publishable_..."
   };
   ```

   The publishable key is meant for a browser. Never put a secret/service-role key in this file or in the browser.

3. Install the Supabase CLI, open a terminal in the project root folder, and run:

   ```text
   supabase login
   supabase link --project-ref your-project-ref
   supabase functions deploy username-auth
   ```

   The function uses Supabase's server-side secret key to create accounts. Supabase provides its keys to Edge Functions; no secret needs to be copied into the website.

4. Serve the site over `http://localhost` or deploy it to an HTTPS host, then open `index.html`. The browser module imports the pinned Supabase JavaScript client from jsDelivr, so the first sign-in also needs internet access.

## How username-only accounts work

Supabase's built-in password sign-in accepts an email address or phone number. The page still shows only a username. The Edge Function privately maps it to a non-deliverable internal address ending in `.invalid`, creates a confirmed Supabase Auth user, then signs in through Supabase. No real email is requested or sent. The private key stays in the Edge Function.

Account creation is open to anyone who can reach the page. A username does not prove a person's identity, and there is no self-service password reset without email or phone. For a classroom demo, choose a password with at least 8 characters and do not reuse a personal password. If this is used beyond the demo, restrict account creation (for example, with class invite codes) and add a recovery path.
