# GaonGhar deployment

This package runs the full rental marketplace on Render or Vercel. Each deployment uses Turso (hosted SQLite) for accounts, rooms, visits, ratings, and photos. Start with a new database unless you have planned a data migration from the existing ChatGPT Sites installation. Its database and photo files are separate from this package.

## Set up the database and administrator

1. Install Node.js 22. Create a database in Turso and obtain its database URL and auth token.
2. Run `npm ci`. Copy `.env.example` to `.env` and fill in the URL, token, and admin email. Choose a private `ADMIN_INITIAL_PASSWORD` of 12–120 characters.
3. Run `npm run admin:setup`. This applies the schema and stores a password hash. Delete the initial password from your local `.env` immediately afterward. For schema-only initialization, use `npm run db:init`.
4. Add only `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and `ADMIN_EMAIL` to the host's environment settings. Keep all secrets out of Git. Use the same admin email as in step 2.

Run the admin setup command again if you need to reset the password. A reset invalidates previous admin sessions. Use different databases for independent production and preview environments. If both hosts deliberately share a database, both use the same records and admin credentials.

## Deploy on Render

Push the extracted project to a GitHub repository. In Render, create a **Blueprint** from that repository and set the three variables above. The included `render.yaml` selects a Free Node web service. You can also create the web service manually with build command `npm ci`, start command `npm start`, and health check `/healthz`.

## Deploy on Vercel

Import the same repository into Vercel. Select the **Other** framework preset, leave the settings from `vercel.json` in place, and add the same three environment variables before deployment. The public frontend and Node function deploy together. Vercel Hobby is for personal, non-commercial use.

## After deployment

- Browse the public home page. The catalog starts empty and fills with approved listings.
- Open `/admin/login` and sign in with the email and password set during database setup.
- In **Website images**, choose **Homepage banner** or one of the bundled room-image slots, then upload a JPEG, PNG, or WebP up to 1.2 MB. Replacements apply without redeploying. **Restore bundled image** restores the original for that slot.
- Room owners can upload actual photos when creating or editing their listings. These photos take priority over the default room images.
- Test one owner signup, room submission, admin approval, and visit request before sharing the site.

Uploaded photos count toward the external database's storage allowance. The database and image files persist independently of Render restarts or Vercel redeployments.
