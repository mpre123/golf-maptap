# ⛳ GolfMapTap

A daily geography game for golf nerds. Find 5 famous courses on the globe each day.

## What's in here

- React + Vite app, ready to deploy to Vercel
- 50 verified courses across 4 difficulty tiers
- Daily challenge mode — everyone gets the same 5 courses each day
- Wordle-style score sharing
- Local-storage streak/stats tracking
- No backend, no auth, no database (yet)

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:5173. The globe will load and you can play.

## Deploy to Vercel (5 minutes)

1. Push this folder to a new GitHub repo:
   ```bash
   cd golf-maptap
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   # create a new repo on github.com, then:
   git remote add origin https://github.com/YOUR_USERNAME/golf-maptap.git
   git push -u origin main
   ```

2. Go to https://vercel.com → "Add New Project" → import your GitHub repo.

3. Vercel auto-detects Vite. Click Deploy. Done — you'll get a URL like `golf-maptap.vercel.app`.

4. (Optional) Add a custom domain in Vercel project settings.

## Project structure

```
src/
  App.jsx              Main game component
  main.jsx             React entry
  styles.css           All styles
  data/
    courses.js         50 courses, tiered, with coords + facts
  utils/
    daily.js           Date-seeded daily course picker
    scoring.js         Haversine distance + scoring curve
    storage.js         localStorage for streaks/stats
```

## How the daily challenge works

The `getDailyCourses()` function takes today's date as a string (`"2026-05-13"`) and runs it through a deterministic seeded random number generator. Every player worldwide gets the **same 5 courses for that date**.

The selection always includes:
- 1 Tier 1 course (gimme — Augusta, St Andrews, etc.)
- 2 Tier 2 courses (well-known)
- 1 Tier 3 course (golf nerd territory)
- 1 Tier 4 course (stumper)

## Adding more courses

Edit `src/data/courses.js`. Just append new entries with the right tier number. The daily picker automatically uses the expanded pool — no other code changes needed.

When adding courses, verify coordinates against Wikipedia or Google Maps. Aim for ~1 mile accuracy.

## Scoring

| Distance | Points |
|---|---|
| 0 mi | 100 |
| 50 mi | 98 |
| 100 mi | 95 |
| 250 mi | 85 |
| 500 mi | 70 |
| 1000 mi | 45 |
| 2000 mi | 20 |
| 4000+ mi | 0 |

Max daily score = 500.

## Roadmap

- [ ] Expand from 50 → 500 courses
- [ ] Optional global leaderboard (would need Supabase)
- [ ] Practice mode (play unlimited rounds without affecting streak)
- [ ] PWA setup for mobile install
- [ ] Course photos on result screen
