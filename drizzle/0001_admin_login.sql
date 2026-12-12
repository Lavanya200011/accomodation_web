CREATE TABLE admin_credentials (
  email_hash TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE admin_sessions (
  token_hash TEXT PRIMARY KEY,
  email_hash TEXT NOT NULL,
  credential_salt TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
