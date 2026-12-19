# MoneyFlow — Deployment Guide ($0/month Free Tier)

## Free-Tier Verification & Constraints
- **Neon PostgreSQL (Free)**: 0.5 GB storage, serverless compute auto-suspends after inactivity (wakes on first query in ~0.5–1.5s). MoneyFlow handles cold starts gracefully with retry messaging and **no artificial keep-alive pings**.
- **Vercel (Hobby Free)**: Static Vite SPA + Serverless Functions in `/api`, 1 daily cron job (configured at `0 1 * * *` UTC = 07:00 `Asia/Dhaka` in `vercel.json`).
- **Google Cloud (Free)**: OAuth 2.0 + Google Sheets API (free within generous personal quotas). No paid billing required.
- **Limitation note**: File receipt binaries are not uploaded to paid object storage (S3/R2). MoneyFlow stores receipt metadata/references (or small local compressed previews in IndexedDB) at $0 cost.

## Step-by-Step Deployment

### 1. Create Neon PostgreSQL Database
1. Create a free project at https://neon.tech (choose `ap-southeast-1` Singapore for low latency from Bangladesh).
2. Copy both the **pooled** (`DATABASE_URL`) and **direct** (`DATABASE_URL_UNPOOLED`) connection strings.

### 2. Configure Google OAuth & Sheets API
1. Go to Google Cloud Console -> create a project.
2. Enable **Google Sheets API**.
3. Configure **OAuth consent screen** (External, add your email as a Test User while in testing mode).
4. Create an **OAuth 2.0 Client ID** (Web application):
   - Authorized JavaScript origins: `https://<your-app>.vercel.app`, `http://localhost:5173`
   - Authorized redirect URIs: `https://<your-app>.vercel.app/api/auth/google/callback`, `http://localhost:5173/api/auth/google/callback`

### 3. Deploy to Vercel
1. Push this repo to GitHub and import it in Vercel.
2. Framework preset: **Vite**, Build command: `npm run build`, Output directory: `dist`.
3. Add all variables from `.env.example` in Vercel -> Project Settings -> Environment Variables.
4. Set `APP_URL=https://<your-app>.vercel.app`.

### 4. Apply Database Schema
```bash
DATABASE_URL_UNPOOLED="<your-direct-url>" npm run db:push
```

### 5. Local Full-Stack Development
Run `npm run dev` for fast frontend work in local IndexedDB mode, or `npx vercel dev` with `.env.local` populated to test `/api/*` serverless routes against Neon locally.
