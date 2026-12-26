// Offline-first store. Everything saves to the phone first (localStorage) and the UI never waits on the network.
// Writes go into an outbox that syncs in order whenever the server can be reached. Ids are made here (UUIDs)
// and every write is a PUT upsert or DELETE, so replaying the outbox after a dropped connection is safe.
//
// One outbox entry per resource path: a later edit replaces the queued write *in place*, so an event's PUT
// always stays ahead of its rounds' PUTs (the server rejects a round for an event it hasn't seen).

import { useSyncExternalStore } from 'react';
import { api, getToken } from './api';

const STORE_KEY = 'merry.store.v1';
const BOOT_KEY = 'merry.bootstrap.v1';
const BOOT_MAX_AGE = 6 * 60 * 60 * 1000;
const RETRY_MS = 30000;

const loadJson = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

// tags: tags added/renamed/hidden on this phone, until the server's tag list (bootstrap) has them.
const EMPTY = { tournaments: {}, games: {}, venues: {}, tags: {}, outbox: [] };
let state = { ...EMPTY, ...loadJson(STORE_KEY, {}) };
let boot = loadJson(BOOT_KEY, null); // { at, leaders, venues, formats, tags, recentOpponents }
let status = { online: navigator.onLine, syncing: false, authFailed: false, lastSyncAt: null, lastError: null };

const listeners = new Set();
let snapshot = { state, boot, status };
const emit = () => {
  snapshot = { state, boot, status };
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useStore = () => useSyncExternalStore(subscribe, () => snapshot);
export const getSnapshot = () => snapshot;

function setState(next) {
  state = next;
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
  emit();
}
function setStatus(patch) {
  status = { ...status, ...patch };
  emit();
}
export function setBoot(b) {
  boot = { ...b, at: Date.now() };
  localStorage.setItem(BOOT_KEY, JSON.stringify(boot));
  emit();
}

export const uuid = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();
export const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

// ---- outbox ---------------------------------------------------------------------------------------------

function enqueue(outbox, method, path, body) {
  const entry = { method, path, body: body || null, at: Date.now() + Math.random() };
  const i = outbox.findIndex((e) => e.path === path);
  if (i === -1) return [...outbox, entry];
  const next = [...outbox];
  next[i] = entry; // replace in place, clearing any old error
  return next;
}

const pendingPaths = () => new Set(state.outbox.map((e) => e.path));

// ---- shapes ---------------------------------------------------------------------------------------------

const tournamentBody = (t) => ({
  clientUpdatedAt: t.clientUpdatedAt, date: t.date, title: t.title, venueId: t.venueId || null,
  format: t.format || null, type: t.type || null, myLeader: t.myLeader || null,
  playerCount: t.playerCount ?? null, rounds: t.rounds ?? null, status: t.status,
  placement: t.placement ?? null, dropped: !!t.dropped, byes: t.byes || [], notes: t.notes || '',
});

// casual inside an event = a side game: no round, not in the event's record.
const gameBody = (g) => ({
  clientUpdatedAt: g.clientUpdatedAt, tournamentId: g.tournamentId || null, casual: !!g.casual,
  round: g.casual ? null : g.round ?? null,
  stage: g.tournamentId && !g.casual ? 'swiss' : null, result: g.result, opponentLeader: g.opponentLeader,
  ...(g.tournamentId ? {} : { myLeader: g.myLeader }), wentFirst: g.wentFirst ?? null, wonDice: g.wonDice ?? null,
  tags: g.tags || [], notes: g.notes || '', playedAt: g.playedAt, tz: g.tz,
});

const fromServerTournament = (t, local) => ({
  id: t._id, source: t.source, imported: !!t.importedFrom, title: t.title, venueId: t.venueId, date: t.date,
  format: t.format, type: t.type, myLeader: t.myLeader, status: t.status, placement: t.placement ?? null,
  playerCount: t.playerCount ?? null, rounds: t.rounds ?? null, dropped: !!t.dropped, byes: t.byes || [],
  notes: t.notes || '', clientUpdatedAt: t.clientUpdatedAt || null,
  record: t.record || (local && local.record) || null, gamesLoaded: !!(local && local.gamesLoaded),
});

const fromServerGame = (g) => ({
  id: g._id.replace(/^irl:/, ''), tournamentId: g.tournamentId || null, round: g.round ?? null,
  casual: g.queue === 'casual',
  result: (g.manual && g.manual.result) || g.result, opponentLeader: g.opponent && g.opponent.leader,
  myLeader: g.me && g.me.leader, wentFirst: g.wentFirst ?? null, wonDice: g.wonDice ?? null,
  tags: (g.manual && g.manual.tags) || [], notes: g.notes || '', playedAt: g.playedAt, tz: g.tz || null,
  clientUpdatedAt: g.clientUpdatedAt || null, imported: !!g.importedFrom,
});

// ---- actions --------------------------------------------------------------------------------------------

export function saveTournament(t) {
  const next = { ...t, clientUpdatedAt: nowIso(), gamesLoaded: true, source: t.source || 'manual' };
  setState({
    ...state,
    tournaments: { ...state.tournaments, [next.id]: next },
    outbox: enqueue(state.outbox, 'PUT', `/tournaments/${next.id}`, tournamentBody(next)),
  });
  sync();
  return next;
}

export function deleteTournament(id) {
  const games = { ...state.games };
  const gamePaths = new Set();
  for (const g of Object.values(games)) {
    if (g.tournamentId === id) {
      delete games[g.id];
      gamePaths.add(`/games/${g.id}`);
    }
  }
  const tournaments = { ...state.tournaments };
  delete tournaments[id];
  // The server deletes an event's rounds with it, so queued writes for those rounds are dropped.
  const outbox = enqueue(state.outbox.filter((e) => !gamePaths.has(e.path)), 'DELETE', `/tournaments/${id}`);
  setState({ ...state, tournaments, games, outbox });
  sync();
}

export function saveGame(g) {
  const next = { ...g, clientUpdatedAt: nowIso() };
  setState({
    ...state,
    games: { ...state.games, [next.id]: next },
    outbox: enqueue(state.outbox, 'PUT', `/games/${next.id}`, gameBody(next)),
  });
  sync();
  return next;
}

export function deleteGame(id) {
  const games = { ...state.games };
  delete games[id];
  setState({ ...state, games, outbox: enqueue(state.outbox, 'DELETE', `/games/${id}`) });
  sync();
}

// A venue typed in on the phone: slug id like the backend's venueSlug().
export const venueSlug = (name) => String(name || '').toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '').slice(0, 41);

export function addVenue(name) {
  const id = venueSlug(name);
  if (!id) return null;
  setState({
    ...state,
    venues: { ...state.venues, [id]: { id, name: name.trim() } },
    outbox: enqueue(state.outbox, 'PUT', `/venues/${id}`, { name: name.trim() }),
  });
  return id;
}

// Add, rename or hide a note tag. A new tag's id comes from its label ("Top-decked" -> "top-decked").
export function saveTag(tag) {
  const next = { tag: tag.tag, label: tag.label.trim(), hidden: !!tag.hidden, custom: !!tag.custom };
  setState({
    ...state,
    tags: { ...state.tags, [next.tag]: next },
    outbox: enqueue(state.outbox, 'PUT', `/tags/${next.tag}`, { label: next.label, hidden: next.hidden }),
  });
  sync();
  return next;
}

export function newTagId(label, taken) {
  let base = venueSlug(label).slice(0, 36) || 'tag';
  if (!/^[a-z]/.test(base)) base = `t-${base}`;
  let id = base;
  for (let i = 2; taken.has(id); i += 1) id = `${base}-${i}`;
  return id;
}

export function discardFailed(path) {
  setState({ ...state, outbox: state.outbox.filter((e) => e.path !== path) });
}
export function retryFailed() {
  setState({ ...state, outbox: state.outbox.map(({ error, ...e }) => e) });
  sync();
}

// ---- sync -----------------------------------------------------------------------------------------------

// One sync at a time; a request during a sync runs another pass right after, so a fresh edit never waits
// for the retry timer.
let flushing = null;
let again = false;
export function sync({ force = false } = {}) {
  if (flushing) {
    again = true;
    return flushing;
  }
  flushing = doSync(force).finally(() => {
    flushing = null;
    if (again) {
      again = false;
      sync();
    }
  });
  return flushing;
}

async function doSync(force) {
  if (!getToken()) return;
  setStatus({ syncing: true });
  try {
    for (;;) {
      const entry = state.outbox.find((e) => !e.error);
      if (!entry) break;
      try {
        await api(entry.method, entry.path, entry.method === 'DELETE' ? null : entry.body);
        // Remove it unless it was edited again while in flight (that newer write still has to go).
        setState({ ...state, outbox: state.outbox.filter((e) => !(e.path === entry.path && e.at === entry.at)) });
      } catch (e) {
        if (e.status === 0 || e.status === 429 || e.status >= 500) {
          setStatus({ online: e.status !== 0, lastError: e.message });
          return; // try again later
        }
        if (e.status === 401) {
          setStatus({ authFailed: true, lastError: 'The saved token was refused' });
          return;
        }
        // 400/404/409: this write will never succeed as is. Keep it visible in Settings, move on.
        setState({ ...state, outbox: state.outbox.map((x) => (x === entry ? { ...x, error: e.message } : x)) });
      }
    }
    await pull(force);
    setStatus({ online: true, authFailed: false, lastSyncAt: Date.now(), lastError: null });
  } catch (e) {
    setStatus({ online: e.status !== 0, lastError: e.message });
  } finally {
    setStatus({ syncing: false });
  }
}

// Refresh from the server. Anything still waiting in the outbox wins over the server's copy.
async function pull(force) {
  // A tag edit that just synced isn't in the cached list yet: refresh it now.
  const tagsSent = Object.keys(state.tags || {}).some((id) => !pendingPaths().has(`/tags/${id}`));
  if (force || tagsSent || !boot || Date.now() - (boot.at || 0) > BOOT_MAX_AGE) {
    setBoot(await api('GET', '/tracker/bootstrap'));
    const pendingTags = pendingPaths();
    const keep = Object.fromEntries(Object.entries(state.tags || {}).filter(([id]) => pendingTags.has(`/tags/${id}`)));
    setState({ ...state, tags: keep });
  }

  const [{ tournaments }, { games }] = await Promise.all([
    api('GET', '/tournaments?limit=60'),
    api('GET', '/games?queue=casual&limit=50'),
  ]);
  const pending = pendingPaths();
  const nextT = { ...state.tournaments };
  const seen = new Set(tournaments.map((t) => t._id));
  const oldest = tournaments.length ? tournaments[tournaments.length - 1].date : '';
  for (const t of tournaments) {
    if (!pending.has(`/tournaments/${t._id}`)) nextT[t._id] = fromServerTournament(t, nextT[t._id]);
  }
  // Gone from the server (deleted elsewhere) and not waiting to be sent: drop it.
  for (const t of Object.values(nextT)) {
    if (!seen.has(t.id) && !pending.has(`/tournaments/${t.id}`) && t.date >= oldest) delete nextT[t.id];
  }
  const nextG = { ...state.games };
  const seenCasual = new Set();
  for (const g of games) {
    const local = fromServerGame(g);
    seenCasual.add(local.id);
    if (!pending.has(`/games/${local.id}`)) nextG[local.id] = local;
  }
  for (const g of Object.values(nextG)) {
    if (!g.tournamentId && !seenCasual.has(g.id) && !pending.has(`/games/${g.id}`)) delete nextG[g.id];
  }
  setState({ ...state, tournaments: nextT, games: nextG });
}

// One event's rounds (the list route only carries records). Quietly does nothing offline.
export async function pullTournament(id) {
  if (!getToken() || pendingPaths().has(`/tournaments/${id}`)) return;
  let data;
  try {
    data = await api('GET', `/tournaments/${encodeURIComponent(id)}`);
  } catch {
    return;
  }
  const pending = pendingPaths();
  const games = { ...state.games };
  const seen = new Set();
  for (const g of data.games) {
    const local = fromServerGame(g);
    seen.add(local.id);
    if (!pending.has(`/games/${local.id}`)) games[local.id] = local;
  }
  for (const g of Object.values(games)) {
    if (g.tournamentId === id && !seen.has(g.id) && !pending.has(`/games/${g.id}`)) delete games[g.id];
  }
  // An edit made while this request was out wins over the server's copy.
  const local = state.tournaments[id];
  const t = pending.has(`/tournaments/${id}`) && local ? local : fromServerTournament(data.tournament, local);
  setState({ ...state, games, tournaments: { ...state.tournaments, [id]: { ...t, gamesLoaded: true } } });
}

// ---- derived --------------------------------------------------------------------------------------------

export const gamesOf = (s, tournamentId) => Object.values(s.games)
  .filter((g) => g.tournamentId === tournamentId)
  .sort((a, b) => (a.round ?? 99) - (b.round ?? 99) || String(a.playedAt).localeCompare(String(b.playedAt)));

// Side games at an event (casual) never count toward its record.
export function recordOf(s, t) {
  if (!t.gamesLoaded && t.record) return t.record;
  const r = { w: 0, l: 0, d: 0, games: 0, byes: (t.byes || []).length };
  for (const g of gamesOf(s, t.id)) {
    if (g.casual) continue;
    r.games += 1;
    if (g.result === 'win') r.w += 1;
    else if (g.result === 'loss') r.l += 1;
    else r.d += 1;
  }
  return r;
}

export const allVenues = (s, b) => {
  const byId = new Map((b ? b.venues : []).map((v) => [v.id, v]));
  for (const v of Object.values(s.venues)) if (!byId.has(v.id)) byId.set(v.id, v);
  return [...byId.values()].sort((a, b2) => a.name.localeCompare(b2.name));
};

// Event titles are made from the venue and type ("Kingslayer Store Treasure Cup"), so every event reads the same
// way, imported ones included. The stored title is only used when there's no venue.
export function eventTitle(t, venues) {
  const venue = venues.find((v) => v.id === t.venueId);
  if (!venue) return t.title || [t.type, 'event'].filter(Boolean).join(' ');
  return [venue.name, t.type].filter(Boolean).join(' ');
}

// Server tags (built-ins first) with this phone's unsynced additions and edits on top.
export function allTags(s, b) {
  const list = ((b && b.tags) || []).map((t) => ({ ...t, ...(s.tags || {})[t.tag] }));
  const known = new Set(list.map((t) => t.tag));
  for (const t of Object.values(s.tags || {})) if (!known.has(t.tag)) list.push(t);
  return list;
}

// ---- triggers -------------------------------------------------------------------------------------------

window.addEventListener('online', () => { setStatus({ online: true }); sync(); });
window.addEventListener('offline', () => setStatus({ online: false }));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
setInterval(() => { if (state.outbox.some((e) => !e.error)) sync(); }, RETRY_MS);
