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
Optional secret `ME_API_TOKEN` builds the backend token into the app (no token prompt on the phone). Only safe because
`/merry` is password-protected on the host like sunny; the workflow refuses to build it in unless the site answers 401.
If that protection is ever removed, rotate `ME_API_TOKEN` on Render.

## Structure
- `src/store.js`: offline-first store in localStorage (events, rounds, an ordered outbox of PUT/DELETE writes,
  cached bootstrap). The UI never waits on the network; `sync()` flushes the outbox then refreshes. One outbox entry
  per path, replaced in place, so an event's PUT stays ahead of its rounds. A queued write wins over server copies.
- `src/api.js`: token client (`VITE_API_BASE` overrides the production API). Screens in `src/screens/`, hash routes in
  `src/App.jsx`, leader picker in `src/leaders.jsx`. `public/sw.js`: offline app shell (production builds only).
- Imported One Piece Trends events/rounds are view-only here.
- Keep `dist/` flat (`assetsDir: ''`, no subfolders in `public/`): the deploy's SFTP action can't create folders.
- Icons: `icon-src/icon.svg`, rendered to `public/*.png` (the Merry ram (Brian's own SVG); background #cfe4f7).

## Testing
Never point a test at the real `OPTCG_Gameplay`. Copy leaders/venues/formats (+ a few events) into a throwaway DB,
run the backend with `PORT=5077 MONGO_DB_GAMEPLAY=OPTCG_Gameplay_trackertest`, and Merry with
`VITE_API_BASE=http://localhost:5077 npm run dev`; drop the DB afterwards.

## Decisions (2026-12-24)
- Tournaments first; casual/practice games through the same round form.
- Required per round: opponent leader + result. Optional: first/second, dice, notes, tag chips.
- Leader only for the MVP (exact deck lists post-MVP). Minimal look for the MVP; custom theme later.
- Offline-first: phone-made UUIDs + PUT upserts, so replays never duplicate (backend rejects stale writes).
- No opponent-name field. Round notes are public through the stats routes (see the plan's privacy notes).

## Decisions (2026-12-25, after the first real event)
- Casual games are a toggle on a game inside an event (queue `casual`, keeps the tournamentId, no round, left out
  of the record). The old standalone casual flow is gone; past standalone casual games still show on Home.
- Event titles are made from venue + type (`eventTitle`), imported events included; no name field. Types: a list
  plus "Other…" for anything new.
- No draws in the round form. Dice before turn order. Round tags can be added in the round form and renamed or
  hidden in Settings.
- Leader art: Limitless CDN images cropped to the top third (they carry a "SAMPLE" mark across the middle). No CORS,
  so the service worker doesn't cache them.
- Possible rework: My leader defaults to the last event's leader. Brian is trying it out.
- The sync badge only shows when something needs attention; sync status lives in Settings.

## Decisions (2026-12-26)
- Full-page wave background (`src/wave-loop.js`, copied from Brian's "Wave loop" Claude artifact): inked look only (no
  cycling), 10 s per wave, set in `src/main.jsx`. Colours are the `--wave-*` variables in `styles.css` (light + dark).
- Text never sits on the bare wave: put it in a card, a form panel, or on its own surface-coloured label.
