## Deployment checklist

### 1. Neon
- Create a Neon Postgres database.
- Copy the connection string.
- Set it as the Render backend environment variable DATABASE_URL.

### 2. Render
- Deploy the backend from the backend folder.
- Set environment variables:
  - DATABASE_URL=<neon-connection-string>
  - SECRET_KEY=<long-random-value>
  - PII_ENCRYPTION_KEY=<fernet-key>
  - ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app
- Render will run the app via the provided render.yaml configuration.

### 3. Vercel
- Deploy the frontend from the frontend folder.
- Set environment variables:
  - NEXT_PUBLIC_API_BASE_URL=https://<your-render-service>.onrender.com

### 4. Database migrations
- After deployment, run:
  - alembic upgrade head
- Set `PII_ENCRYPTION_KEY` before running the migration that encrypts existing SIN and credential values.
- Or use Render's shell to run the seed script if you want demo data.
