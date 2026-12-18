# Lumera HC-03 — Remote Deployment (Render / Railway) & Android Setup

This project ships a unified Docker container (`Dockerfile` at the repository root) that builds and serves:

1. **React + TypeScript Hospital Frontend** (`FULL_CODE/frontend/dist`)
2. **FastAPI Backend + Calibrated CatBoost `h3_prod_v1.1.0` ML Engine**
3. **Wearable Telemetry, Patient Enrollment & Agentic Coordination APIs**

---

## Option A: Deploy on Render (Blueprint)

1. Go to **Render Dashboard → New → Blueprint** and select repository **`manasvignesh/Zenith-HC-03`**.
2. Choose branch **`feature/lumera-core`** (or `main` once merged).
3. Render automatically reads `render.yaml` at the repo root (`runtime: docker`, `dockerfilePath: ./Dockerfile`, `healthCheckPath: /api/v1/health/ready`, `H3_AUTH_SECRET` auto-generated).
4. When prompted for `sync: false` environment variables:
   - **`H3_DATABASE_URL`**: Your Neon PostgreSQL connection string (`postgresql://...?sslmode=require`) for staff credential verification.
   - **`GROQ_API_KEY`** *(optional)*: Groq API key for AI clinical analysis notes (falls back safely to deterministic synthesis if omitted).
5. Wait for the build and `/api/v1/health/ready` check to turn **Live**, then copy your `https://<service>.onrender.com` URL.

> **Persistence Note:** On Render's free tier, local disk (`/app/runtime_data`) resets on container restart/spin-down (`test.csv` re-indexes automatically in ~9s; Neon `staff_credentials` and `H3_AUTH_SECRET` persist). On a paid plan, attach a Render Disk at `/app/runtime_data` so uploaded patients, worklists, and telemetry survive restarts.

---

## Option B: Deploy on Railway

1. Go to **Railway Dashboard → New Project → Deploy from GitHub repo** and pick **`manasvignesh/Zenith-HC-03`** (`feature/lumera-core`).
2. Railway automatically picks up `railway.toml` and `Dockerfile`.
3. Add these **Variables** in Railway before or right after creation:
   - `H3_LOCAL_DEMO_MODE=0`
   - `H3_REQUIRE_PROD_SECRET=1`
   - `H3_AUTH_SECRET=<random-32+-char-string>`
   - `H3_ENABLE_WEARABLES=1`
   - `H3_RATE_LIMIT_ENABLED=1`
   - `H3_DB_PATH=/app/runtime_data/h3_app.db`
   - `H3_DATABASE_URL=<your-neon-postgresql-connection-string>`
   - `GROQ_API_KEY=<optional-groq-api-key>`
4. *(Optional)* Mount a Railway Volume at `/app/runtime_data` (and set `RAILWAY_RUN_UID=0` if mounting a root-owned volume) to persist SQLite state across redeploys.
5. Generate a public domain under **Settings → Networking → Generate Domain**.

---

## Connecting the Lumera Android App

After your remote HTTPS URL (`https://your-service.onrender.com` or `https://your-service.up.railway.app`) is live:

### Method 1 — No Rebuild Needed (Existing Debug APK)
1. If already signed in locally, open **Settings → Sign out** inside the Android app so you return to the enrollment screen.
2. Tap **Hospital connection settings**.
3. Enter your remote `https://...` URL and tap **Save address**.
4. Issue a fresh enrollment code from the **remote hospital dashboard** and enroll on the phone.

### Method 2 — Rebuild APK with Pre-Configured Remote URL
Run from the repo root once you have your deployed HTTPS URL:

```powershell
.\FULL_CODE\scripts\build_android_remote_apk.ps1 -CloudUrl "https://<your-deployed-domain>" -BuildType debug
```

Or for an unsigned release APK:

```powershell
.\FULL_CODE\scripts\build_android_remote_apk.ps1 -CloudUrl "https://<your-deployed-domain>" -BuildType release
```

This sets `BuildConfig.CLOUD_PRESET_URL` (enabling the **Hospital HTTPS** quick-select button in debug builds and setting `DEFAULT_SERVER_URL` in release builds).
