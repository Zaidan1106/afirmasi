# afirmasi


## Production credential initialization

The backend now stores the admin username and bcrypt password hash in the Neon table
`public.admin_credentials`. On first startup, it creates this table and imports
`ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH` from the Render environment.

Before the first deployment of this change, configure these Render variables:
- `ADMIN_USERNAME`: the initial admin username.
- `ADMIN_PASSWORD_HASH`: generate locally with `node src/scripts/generatePasswordHash.js`
  from the backend directory. Never commit the hash or plaintext password.

After the first startup, credential changes made from the admin dashboard are stored
in PostgreSQL. Existing JWT sessions are invalidated when credentials change.
The environment variables are only used to initialize the database row once.
