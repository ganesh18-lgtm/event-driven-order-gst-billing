-- Database-per-Service isolation on shared PostgreSQL server
-- store_db: Owned exclusively by PHP (Laravel)
-- billing_db: Owned exclusively by .NET (ASP.NET Core + EF Core)
-- n8n_db: Owned exclusively by n8n Queue Mode metadata

SELECT 'CREATE DATABASE store_db'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'store_db')\gexec

SELECT 'CREATE DATABASE billing_db'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'billing_db')\gexec

SELECT 'CREATE DATABASE n8n_db'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'n8n_db')\gexec

\c store_db
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

\c billing_db
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
