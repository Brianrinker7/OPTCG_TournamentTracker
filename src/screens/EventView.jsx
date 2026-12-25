import React, { useEffect, useState } from 'react';
import { useStore, gamesOf, recordOf, saveTournament, deleteTournament, pullTournament, allVenues, uuid } from '../store';
import { useLeaders, leaderName, LeaderLine } from '../leaders';
import { TopBar, go, formatDate, recordText, ordinal, RESULT_LABEL } from '../ui';

const intOrNull = (v) => (v === '' || v == null ? null : Number.parseInt(v, 10));

export default function EventView({ id }) {
  const { state, boot } = useStore();
  const { byId } = useLeaders();
  const t = state.tournaments[id];
  const [placement, setPlacement] = useState(t ? t.placement ?? '' : '');
  const [dropped, setDropped] = useState(t ? !!t.dropped : false);

  useEffect(() => { pullTournament(id); }, [id]);

  if (!t) {
    return (<><TopBar back="/" /><main className="page"><p className="empty">That event isn’t on this phone.</p></main></>);
  }

  const games = gamesOf(state, id);
  const record = recordOf(state, t);
  const editable = !t.imported;
  const played = [...games.map((g) => g.round || 0), ...(t.byes || [])];
  const nextRound = (played.length ? Math.max(...played) : 0) + 1;
  const venue = allVenues(state, boot).find((v) => v.id === t.venueId);
  const loading = !t.gamesLoaded && record && record.games > games.length;

  // Rounds and byes in one list, by round number.
  const rows = [
    ...games.map((g) => ({ round: g.round, game: g })),
    ...(t.byes || []).map((r) => ({ round: r, bye: true })),
  ].sort((a, b) => (a.round ?? 99) - (b.round ?? 99));

  const addBye = () => saveTournament({ ...t, byes: [...(t.byes || []), nextRound] });
  const removeBye = (r) => saveTournament({ ...t, byes: (t.byes || []).filter((x) => x !== r) });
  const finish = () => saveTournament({ ...t, status: 'complete', placement: intOrNull(placement), dropped });
  const reopen = () => saveTournament({ ...t, status: 'inProgress' });
  const remove = () => {
    if (window.confirm(`Delete “${t.title}” and its ${games.length} rounds?`)) {
      deleteTournament(id);
      go('/');
    }
  };

  return (
    <>
      <TopBar back="/" title={t.title} />
      <main className="page">
        <section className="summary">
          <div className="summary_record">{recordText(record)}</div>
          <div className="summary_meta">
            <LeaderLine id={t.myLeader} />
            <span className="row_meta">
              {[formatDate(t.date), venue && venue.name, t.format, t.type].filter(Boolean).join(' · ')}
            </span>
            {record && record.byes > 0 && <span className="row_meta">{record.byes} bye{record.byes > 1 ? 's' : ''}</span>}
            {t.status === 'complete' && (
              <span className="row_meta">
                {t.placement ? `${ordinal(t.placement)}${t.playerCount ? ` of ${t.playerCount}` : ''}` : 'Finished'}
                {t.dropped ? ' · dropped' : ''}
              </span>
            )}
          </div>
        </section>

        {editable && t.status === 'inProgress' && (
          <div className="actions">
            <button type="button" className="btn btn_primary" onClick={() => go(`/event/${id}/round/${uuid()}?r=${nextRound}`)}>
              Log round {nextRound}
            </button>
            <button type="button" className="btn" onClick={addBye}>Bye</button>
          </div>
        )}

        <section>
          <h2 className="section_title">Rounds{t.rounds ? ` (${t.rounds} Swiss)` : ''}</h2>
          {loading && <p className="empty">Loading rounds…</p>}
          {!loading && rows.length === 0 && <p className="empty">No rounds yet.</p>}
          <ul className="list">
            {rows.map((r) => (r.bye ? (
              <li key={`bye${r.round}`} className="row">
                <span className="row_round">R{r.round}</span>
                <span className="row_main"><span className="row_title">Bye</span></span>
                {editable && t.status === 'inProgress' && (
                  <button type="button" className="link" onClick={() => removeBye(r.round)}>Remove</button>
                )}
              </li>
            ) : (
              <li key={r.game.id}>
                <a className="row" href={editable ? `#/event/${id}/round/${r.game.id}` : undefined}>
                  <span className="row_round">R{r.game.round ?? '?'}</span>
                  <span className="row_main">
                    <span className="row_title">{leaderName(byId, r.game.opponentLeader)}</span>
                    <span className="row_meta">
                      {[r.game.wentFirst === true ? 'Went 1st' : r.game.wentFirst === false ? 'Went 2nd' : null,
                        r.game.notes ? `“${r.game.notes.slice(0, 60)}${r.game.notes.length > 60 ? '…' : ''}”` : null]
                        .filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className={`row_result result_${r.game.result}`}>{RESULT_LABEL[r.game.result]}</span>
                </a>
              </li>
            )))}
          </ul>
        </section>

        {editable && t.status === 'inProgress' && (
          <section className="card">
            <h2 className="section_title">Finish</h2>
            <div className="grid2">
              <div className="field">
                <label className="label" htmlFor="fin_place">Placement</label>
                <input id="fin_place" type="number" inputMode="numeric" min="1" className="input" placeholder="Optional"
                  value={placement} onChange={(e) => setPlacement(e.target.value)} />
              </div>
              <label className="check">
                <input type="checkbox" checked={dropped} onChange={(e) => setDropped(e.target.checked)} />
                Dropped
              </label>
            </div>
            <button type="button" className="btn btn_block" onClick={finish}>Finish event</button>
          </section>
        )}

        {editable && (
          <div className="footer_links">
            <a className="link" href={`#/event/${id}/edit`}>Edit details</a>
            {t.status === 'complete' && <button type="button" className="link" onClick={reopen}>Reopen</button>}
            <button type="button" className="link link_danger" onClick={remove}>Delete event</button>
          </div>
        )}
        {!editable && <p className="empty">Imported from One Piece Trends: view only.</p>}
      </main>
    </>
  );
}
