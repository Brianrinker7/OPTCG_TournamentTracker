import React, { useMemo, useState } from 'react';
import { useStore, saveGame, deleteGame, nowIso, timeZone } from '../store';
import { LeaderPicker } from '../leaders';
import { TopBar, Seg, go } from '../ui';

const RESULTS = [
  { value: 'win', label: 'Win', tone: 'win' },
  { value: 'loss', label: 'Loss', tone: 'loss' },
  { value: 'draw', label: 'Draw' },
];

// One round of an event (tournamentId) or a casual game (no tournamentId). Required: opponent + result.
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
    id: gameId, tournamentId: t ? t.id : null, round: t ? round : null, result: null, opponentLeader: null,
    myLeader: t ? t.myLeader : myRecent[0] || null, wentFirst: null, wonDice: null, tags: [], notes: '',
    playedAt: nowIso(), tz: timeZone(),
  });
  const set = (patch) => setG((x) => ({ ...x, ...patch }));

  if (tournamentId && !t) {
    return (<><TopBar back="/" /><main className="page"><p className="empty">That event isn’t on this phone.</p></main></>);
  }
  if (existing && existing.imported) {
    return (<><TopBar back={back} /><main className="page"><p className="empty">Imported rounds are view only.</p></main></>);
  }

  const canSave = g.opponentLeader && g.result && (t || g.myLeader);
  const toggleTag = (tag) => set({ tags: g.tags.includes(tag) ? g.tags.filter((x) => x !== tag) : [...g.tags, tag] });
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
  const title = t ? `Round ${g.round ?? ''}` : 'Casual game';

  return (
    <>
      <TopBar back={back} title={existing ? `Edit ${title.toLowerCase()}` : title} />
      <main className="page">
        <form className="form" onSubmit={save}>
          {!t && (
            <LeaderPicker label="My leader" value={g.myLeader} onChange={(v) => set({ myLeader: v })} suggestions={myRecent} required />
          )}
          <LeaderPicker label="Opponent" value={g.opponentLeader} onChange={(v) => set({ opponentLeader: v })} suggestions={recentOpponents} required />
          <Seg label="Result" options={RESULTS} value={g.result} onChange={(v) => set({ result: v })} big />

          <div className="grid2">
            <Seg label="Turn order" options={[{ value: true, label: '1st' }, { value: false, label: '2nd' }]}
              value={g.wentFirst} onChange={(v) => set({ wentFirst: v })} optional />
            <Seg label="Dice" options={[{ value: true, label: 'Won' }, { value: false, label: 'Lost' }]}
              value={g.wonDice} onChange={(v) => set({ wonDice: v })} optional />
          </div>

          {boot && boot.tags && (
            <div className="field">
              <span className="label">Tags</span>
              <div className="chips">
                {boot.tags.map((x) => (
                  <button key={x.tag} type="button" aria-pressed={g.tags.includes(x.tag)}
                    className={g.tags.includes(x.tag) ? 'chip is_on' : 'chip'} onClick={() => toggleTag(x.tag)}>
                    {x.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="field">
            <label className="label" htmlFor="rd_notes">Notes</label>
            <textarea id="rd_notes" className="input" rows="3" maxLength={2000} placeholder="Optional"
              value={g.notes} onChange={(e) => set({ notes: e.target.value })} />
          </div>

          {t && (
            <div className="field field_narrow">
              <label className="label" htmlFor="rd_round">Round</label>
              <input id="rd_round" type="number" inputMode="numeric" min="1" max="20" className="input"
                value={g.round ?? ''} onChange={(e) => set({ round: e.target.value ? Number.parseInt(e.target.value, 10) : null })} />
            </div>
          )}

          {existing && <button type="button" className="link link_danger" onClick={remove}>Delete game</button>}

          <div className="sticky_save">
            <button type="submit" className="btn btn_primary btn_block" disabled={!canSave}>
              {canSave ? 'Save' : 'Pick opponent and result'}
            </button>
          </div>
        </form>
      </main>
    </>
  );
}
