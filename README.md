# Portfolio setup

## Folders
    index.html  admin-login.html  admin.html  robots.txt
    css/style.css
    js/config.js  js/public.js  js/admin.js
    supabase/schema.sql

## Steps
1. Create a project at supabase.com.
2. New database: run `supabase/schema.sql`. Database made with an older version: run `supabase/upgrade.sql` instead. This creates tables, indexes, RLS policies and the `media` storage bucket.
3. Authentication > Sign In / Providers: keep Email on, turn **off** "Allow new users to sign up".
4. Authentication > Users > Add user: enter your email and a strong password, with auto-confirm on.
5. SQL Editor, using your email:

       insert into public.admins select id from auth.users where email = 'you@example.com';

6. Copy the Project URL and publishable (or anon) key from the API settings into `js/config.js`.
7. Test locally: run `python -m http.server 5500` in this folder, then open http://localhost:5500
8. Sign in at http://localhost:5500/admin-login.html and add your content, photo and resume.
9. Deploy the folder to Netlify, Vercel or GitHub Pages. No build step is needed.

## Security checks before going live
- In a private window, `admin.html` must redirect to the login page.
- Never put the secret or service_role key in any file here.
- Supabase stores a session token (not your password) in the browser. Sign out on shared computers.
- Files in `media` are public to anyone with the link, including files on hidden items.
- The contact form has no rate limit or CAPTCHA. If spam appears, add one through an Edge Function.
