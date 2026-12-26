import React, { useMemo, useState } from 'react';
import { useStore, saveGame, deleteGame, saveTag, newTagId, allTags, nowIso, timeZone } from '../store';
import { LeaderPicker } from '../leaders';
import { TopBar, Seg, go } from '../ui';

// No draws in this game (Brian, 2026-12-25); an old imported draw still shows as one.
const RESULTS = [
  { value: 'win', label: 'Win', tone: 'win' },
  { value: 'loss', label: 'Loss', tone: 'loss' },
];

// One round of an event, a casual side game at an event (casual: true), or an old standalone casual game
// (no tournamentId). Required: opponent + result.
export default function RoundForm({ tournamentId, gameId, round }) {
  const { state, boot } = useStore();
  const t = tournamentId ? state.tournaments[tournamentId] : null;
  const existing = state.games[gameId];
  const back = t ? `/event/${t.id}` : '/';

  // Opponents I've logged on this phone lately (not yet in the server's list) first, then the server's list.
  const recentOpponents = useMemo(() => {
    const local = Object.values(state.games).sort((a, b) => String(b.playedAt).localeCompare(String(a.playedAt)))
      .slice(0, 10).map((g) => g.opponentLeader);
    return [...new Set([...local, ...((boot && boot.recentOpponents) || []).map((o) => o.id)])].filter(Boolean);
  }, [state.games, boot]);
  const myRecent = useMemo(() => {
    const items = [
      ...Object.values(state.games).filter((g) => !g.tournamentId).map((g) => [g.playedAt, g.myLeader]),
      ...Object.values(state.tournaments).map((x) => [x.date, x.myLeader]),
    ].sort((a, b) => String(b[0]).localeCompare(String(a[0])));
    return [...new Set(items.map((x) => x[1]).filter(Boolean))];
  }, [state.games, state.tournaments]);

  const [g, setG] = useState(() => existing || {
    id: gameId, tournamentId: t ? t.id : null, round: t ? round : null, casual: !t, result: null, opponentLeader: null,
    myLeader: t ? t.myLeader : myRecent[0] || null, wentFirst: null, wonDice: null, tags: [], notes: '',
    playedAt: nowIso(), tz: timeZone(),
  });
  const [newTag, setNewTag] = useState(null); // null = closed, string = typing
  const set = (patch) => setG((x) => ({ ...x, ...patch }));

  if (tournamentId && !t) {
    return (<><TopBar back="/" /><main className="page"><p className="empty">That event isn’t on this phone.</p></main></>);
  }
  if (existing && existing.imported) {
    return (<><TopBar back={back} /><main className="page"><p className="empty">Imported rounds are view only.</p></main></>);
  }

  const tags = allTags(state, boot);
  const shownTags = tags.filter((x) => !x.hidden || g.tags.includes(x.tag));
  const results = g.result === 'draw' ? [...RESULTS, { value: 'draw', label: 'Draw' }] : RESULTS;
  const canSave = g.opponentLeader && g.result && (t || g.myLeader);
  const toggleTag = (tag) => set({ tags: g.tags.includes(tag) ? g.tags.filter((x) => x !== tag) : [...g.tags, tag] });
  const addTag = () => {
    const label = (newTag || '').trim();
    if (!label) return;
    const same = tags.find((x) => x.label.toLowerCase() === label.toLowerCase());
    const tag = same ? (same.hidden ? saveTag({ ...same, hidden: false }) : same)
      : saveTag({ tag: newTagId(label, new Set(tags.map((x) => x.tag))), label, custom: true });
    if (!g.tags.includes(tag.tag)) set({ tags: [...g.tags, tag.tag] });
    setNewTag(null);
  };
  const save = (e) => {
    e.preventDefault();
    if (!canSave) return;
    saveGame(g);
    go(back);
  };
  const remove = () => {
    if (window.confirm('Delete this game?')) {
      deleteGame(g.id);
      go(back);
    }
  };
  const sideGame = t && g.casual;
  const title = !t ? 'Casual game' : sideGame ? 'Casual game' : `Round ${g.round ?? ''}`;
  const cta = existing ? 'Save' : sideGame || !t ? 'Log game' : 'Log round';

  return (
    <>
      <TopBar back={back} title={existing ? `Edit ${title.toLowerCase()}` : title} />
      <main className="page">
        <form className="form" onSubmit={save}>
          {t && (
            <label className="toggle">
              <input type="checkbox" checked={!!g.casual} onChange={(e) => set({ casual: e.target.checked })} />
              <span className="toggle_text">
                <span className="toggle_label">Casual game</span>
                <span className="hint">Played on the side; not part of the event’s record</span>
              </span>
            </label>
          )}
          {!t && (
            <LeaderPicker label="My leader" value={g.myLeader} onChange={(v) => set({ myLeader: v })} suggestions={myRecent} required />
          )}
          <LeaderPicker label="Opponent" value={g.opponentLeader} onChange={(v) => set({ opponentLeader: v })} suggestions={recentOpponents} required />
          <Seg label="Result" options={results} value={g.result} onChange={(v) => set({ result: v })} big />

          <div className="grid2">
            <Seg label="Dice" options={[{ value: true, label: 'Won' }, { value: false, label: 'Lost' }]}
              value={g.wonDice} onChange={(v) => set({ wonDice: v })} optional />
            <Seg label="Turn order" options={[{ value: true, label: '1st' }, { value: false, label: '2nd' }]}
              value={g.wentFirst} onChange={(v) => set({ wentFirst: v })} optional />
          </div>

          <div className="field">
            <span className="label">Tags</span>
            <div className="chips">
              {shownTags.map((x) => (
                <button key={x.tag} type="button" aria-pressed={g.tags.includes(x.tag)}
                  className={g.tags.includes(x.tag) ? 'chip is_on' : 'chip'} onClick={() => toggleTag(x.tag)}>
                  {x.label}
                </button>
              ))}
              {newTag === null && (
                <button type="button" className="chip chip_add" onClick={() => setNewTag('')}>+ New tag</button>
              )}
            </div>
            {newTag !== null && (
              <div className="inline">
                <input className="input" placeholder="Tag name" maxLength={40} autoFocus value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }} />
                <button type="button" className="btn" onClick={addTag} disabled={!newTag.trim()}>Add</button>
                <button type="button" className="link" onClick={() => setNewTag(null)}>Cancel</button>
              </div>
            )}
            <a className="hint hint_link" href="#/settings">Rename or hide tags in Settings</a>
          </div>

          <div className="field">
            <label className="label" htmlFor="rd_notes">Notes</label>
            <textarea id="rd_notes" className="input" rows="3" maxLength={2000} placeholder="Optional"
              value={g.notes} onChange={(e) => set({ notes: e.target.value })} />
          </div>

          {t && !g.casual && (
            <div className="field field_narrow">
              <label className="label" htmlFor="rd_round">Round</label>
              <input id="rd_round" type="number" inputMode="numeric" min="1" max="20" className="input"
                value={g.round ?? ''} onChange={(e) => set({ round: e.target.value ? Number.parseInt(e.target.value, 10) : null })} />
            </div>
          )}

          {existing && <button type="button" className="link link_danger" onClick={remove}>Delete game</button>}

          <div className="sticky_save">
            <button type="submit" className="btn btn_primary btn_block" disabled={!canSave}>{cta}</button>
          </div>
        </form>
      </main>
    </>
  );
}
