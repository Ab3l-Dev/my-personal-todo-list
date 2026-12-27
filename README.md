# My Personal Todo List

A Microsoft To Do-inspired web app with cloud-saved tasks, custom lists, My Day,
importance flags, due dates, and notes. Supabase provides hosted PostgreSQL and
user authentication; the Node server exposes the app's authenticated API.

## Supabase setup

1. In Supabase, create a project under the **Ab3l-Dev's Org** organization.
2. In the Supabase SQL Editor, run [`supabase/schema.sql`](./supabase/schema.sql).
   This creates the `todo_lists` and `tasks` tables and enables per-user row-level
   security policies.
3. In **Project Settings → API**, copy the Project URL and the publishable key
   (or legacy `anon` key). Do not use a `service_role` or secret key.
4. Copy `.env.example` to `.env` and set `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
   For example, run `cp .env.example .env`, then edit `.env`. It is ignored by Git.
5. In **Authentication → URL Configuration**, add the app's URL to the allowed
   site URLs. For local development, use `http://localhost:4173`.
6. Start the app:

   ```bash
   npm start
   ```

   Open `http://localhost:4173`, create an account, then sign in. If email
   confirmation is enabled, confirm your email before signing in.

The app server verifies Supabase access tokens and forwards database requests
using the signed-in user's token. Supabase row-level security ensures users can
only read or modify their own rows. The service-role key is never used by the app.
Deploy the Node server to a host when you want the app available beyond your
development machine; Supabase continues to host the database.

## API

- `POST /api/auth/signup`, `/api/auth/login`, `/api/auth/refresh`
- `GET /api/auth/user`, `POST /api/auth/logout`
- `GET|POST /api/tasks`, `PATCH|DELETE /api/tasks/:id`
- `GET|POST /api/lists`

## Tests

```bash
npm test
```

## Project structure

```text
.
├── public/
│   └── index.html
├── src/
│   ├── api.js
│   ├── app.js
│   ├── styles.css
│   └── todoStore.js
├── supabase/
│   └── schema.sql
├── tests/
│   └── todoStore.test.js
├── .env.example
├── package.json
├── server.js
└── README.md
```