# Dayflow — Setup & Cross-Platform Deployment Guide

Dayflow is a unified **To-Do + Reminders + Habitify-style Habit Tracker** with **Google Gemini voice control** and **real-time Supabase cloud sync** across macOS, Android phones, and Android tablets.

---

## Step 1: Test Locally on macOS Right Now

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in Chrome, Safari, or Edge.
- Out of the box, Dayflow runs in **Local Mode** with sample tasks & habits so you can test every feature immediately.
- Press **`⌘K`** (or tap **Speak to Gemini**) to try voice or typed commands.

---

## Step 2: Add Free Google Gemini API Key

1. Go to [Google AI Studio](https://aistudio.google.com/apikey) and click **Create API key** (free tier available).
2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
3. Paste your key into `.env.local`:
   ```env
   GEMINI_API_KEY=your-gemini-api-key-here
   ```
   *(Tip: You can also paste it inside the app's **Settings** modal for instant local testing without restarting.)*
4. Restart `npm run dev` — Gemini Direct Audio transcription + multi-action natural-language voice commands will now be active!

Example voice commands:
- *"I finished my morning workout and drank 2 glasses of water"*
- *"Remind me to pay electricity bill tomorrow at 6 PM"*
- *"Add a daily evening habit to meditate for 10 minutes"*
- *"What's left for today?"*

---

## Step 3: Set Up Free Supabase Cloud Sync + Google Sign-In

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the entire contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
   - This creates `tasks`, `habits`, and `habit_logs` with strict Row Level Security and enables **Supabase Realtime** for instant cross-device sync.
3. Copy your project credentials from **Project Settings → API** into `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   ```
4. Enable **Google Sign-In**:
   - In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an **OAuth 2.0 Client ID (Web application)**.
   - Add Supabase's callback URL as an Authorized Redirect URI:
     `https://<your-project-id>.supabase.co/auth/v1/callback`
   - In Supabase Dashboard → **Authentication → Providers → Google**, enable Google and paste your Google Client ID & Client Secret.
   - In Supabase Dashboard → **Authentication → URL Configuration**, add:
     - Site URL: `http://localhost:3000` (update to your Vercel URL after deploying)
     - Additional Redirect URLs: `http://localhost:3000/auth/callback` and `https://your-app.vercel.app/auth/callback`

---

## Step 4: Deploy Free on Vercel

1. Push this repo to GitHub.
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your GitHub repository.
3. Add these Environment Variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
4. Click **Deploy**! (HTTPS is automatic, which also enables Android microphone + PWA install + Notifications.)
5. Update your Supabase **Authentication → URL Configuration** with your new `https://<your-app>.vercel.app` URL and `https://<your-app>.vercel.app/auth/callback`.

---

## Step 5: Install as an App on macOS, Android Phone & Android Tablet

- **macOS (Chrome / Edge):** Visit your URL → click the **Install** icon in the address bar → Dayflow launches in its own standalone macOS window and Dock icon. *(In Safari: File → Add to Dock.)*
- **Android Phone (Chrome):** Visit your Vercel URL → tap **⋮ (Menu) → Install app** → Dayflow installs to your home screen & app drawer with full-screen UI, voice mic FAB, and notifications.
- **Android Tablet (Chrome):** Same install step — Dayflow automatically expands into a split-screen tablet layout with sidebar navigation and 2-column Today & Habit views.

Sign in with the same Google account on all 3 devices — checking off a habit by voice on your Android phone updates your Mac and Android tablet in real time!
