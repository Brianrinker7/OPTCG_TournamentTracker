# CLAUDE.md (Tournament Tracker, "Merry")

Supplements the monorepo-root `CLAUDE.md`. Plan and decisions: root `PLAN_tournament_tracker.md`.

Installable PWA for logging IRL One Piece TCG tournaments round by round (and casual games) from a phone,
replacing One Piece Trends. Writes go to the backend's token-protected tracker routes (`/api/me/tracker/bootstrap`,
`/api/me/tournaments`, `/api/me/games`, `/api/me/venues`; backend `gameplay/tracker.js`), which store the same
shapes the One Piece Trends import does, so rounds show up in the main app's Insights Play tab.

## Commands
```
npm run dev      # Vite dev server on :5174
npm run build    # production bundle -> dist/
npm run preview  # preview the build
```

## Deploy
Push to `main` → GitHub Action (`.github/workflows/deploy.yml`) builds and uploads `dist/` over SFTP to the host's
`/merry` folder → https://merry.brinker.design. Repo secrets `FTP_USER` / `FTP_PASSWORD` (same as the frontend's).

## Decisions (2026-12-24)
- Tournaments first; casual/practice games through the same round form.
- Required per round: opponent leader + result. Optional: first/second, dice, notes, tag chips.
- Leader only for the MVP (exact deck lists post-MVP). Minimal look for the MVP; custom theme later.
- Offline-first: phone-made UUIDs + PUT upserts, so replays never duplicate (backend rejects stale writes).
- No opponent-name field. Round notes are public through the stats routes (see the plan's privacy notes).
