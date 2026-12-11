-- Create the application role without BYPASSRLS.
-- All app connections use this role; RLS is never bypassed.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'docchat_app') THEN
    CREATE ROLE docchat_app LOGIN PASSWORD 'docchat_app_local' NOINHERIT;
  END IF;
END
$$;

-- The app role needs access to the docchat database
GRANT CONNECT ON DATABASE docchat TO docchat_app;
GRANT CREATE ON DATABASE docchat TO docchat_app;

-- Grant schema usage and default privileges so migrations by docchat_admin
-- produce tables the app role can use
GRANT USAGE, CREATE ON SCHEMA public TO docchat_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO docchat_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO docchat_app;

-- Enable pgvector extension (requires superuser, done here by docchat_admin)
CREATE EXTENSION IF NOT EXISTS vector;
