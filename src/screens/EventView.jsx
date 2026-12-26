import React, { useEffect, useState } from 'react';
import {
  useStore, gamesOf, recordOf, saveTournament, deleteTournament, pullTournament, allVenues, eventTitle, uuid,
} from '../store';
import { useLeaders, leaderName, LeaderArt } from '../leaders';
import { TopBar, go, formatDate, recordText, ordinal, RESULT_LABEL, NoteIcon, DiceIcon } from '../ui';

const intOrNull = (v) => (v === '' || v == null ? null : Number.parseInt(v, 10));

// One game as a compact row: round, opponent art + name, then notes / dice / turn order, result last.
function GameRow({ game, badge, href }) {
  const { byId } = useLeaders();
  const set = game.opponentLeader ? game.opponentLeader.split('-')[0] : '';
  return (
    <li>
      <a className="game" href={href}>
        <span className="game_badge">{badge}</span>
        <LeaderArt id={game.opponentLeader} size="sm" />
        <span className="game_main">
          <span className="game_set">{set}</span>
          <span className="game_name">{leaderName(byId, game.opponentLeader)}</span>
        </span>
        <span className="game_facts">
          {game.notes ? <NoteIcon /> : <span className="icon" />}
          {game.wonDice != null ? <DiceIcon won={game.wonDice} /> : <span className="icon" />}
          <span className="game_turn">{game.wentFirst === true ? '1st' : game.wentFirst === false ? '2nd' : ''}</span>
        </span>
        <span className={`pill pill_${game.result}`}>{RESULT_LABEL[game.result]}</span>
      </a>
    </li>
  );
}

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

  const venues = allVenues(state, boot);
  const title = eventTitle(t, venues);
  const all = gamesOf(state, id);
  const games = all.filter((g) => !g.casual);
  const side = all.filter((g) => g.casual);
  const record = recordOf(state, t);
  const editable = !t.imported;
  const live = editable && t.status === 'inProgress';
  const played = [...games.map((g) => g.round || 0), ...(t.byes || [])];
  const nextRound = (played.length ? Math.max(...played) : 0) + 1;
  const venue = venues.find((v) => v.id === t.venueId);
  const loading = !t.gamesLoaded && record && record.games > games.length;
  const href = (g) => (editable ? `#/event/${id}/round/${g.id}` : undefined);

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
    if (window.confirm(`Delete “${title}” and its ${all.length} games?`)) {
      deleteTournament(id);
      go('/');
    }
  };

  const standing = t.status === 'complete'
    ? [t.placement ? ordinal(t.placement) : 'Finished', t.playerCount ? `${t.playerCount} players` : null, t.dropped ? 'Dropped' : null]
    : ['In progress', t.playerCount ? `${t.playerCount} players` : null];

  return (
    <>
      <TopBar back="/" />
      <main className="page">
        <section className="event_head card">
          <div className="event_title_row">
            <h1 className="event_title">{title}</h1>
            <span className="chips_inline">
              {t.format && <span className="tag tag_format">{t.format}</span>}
              {t.type && <span className="tag tag_type">{t.type}</span>}
            </span>
          </div>
          <div className="event_body">
            <LeaderArt id={t.myLeader} size="lg" />
            <div className="event_stats">
              <div className="event_pair">
                <span>
                  <span className="game_set">{t.myLeader ? t.myLeader.split('-')[0] : ''}</span>
                  <span className="event_leader">{leaderName(byId, t.myLeader)}</span>
                </span>
                <span className="event_record_box">
                  <span className="game_set">Record</span>
                  <span className="event_record">{recordText(record)}</span>
                </span>
              </div>
              <div className="event_standing">
                {standing.filter(Boolean).map((x, i) => <span key={x}>{i > 0 && <span className="dot_sep">•</span>}{x}</span>)}
              </div>
            </div>
          </div>
          <div className="event_meta">
            {[formatDate(t.date), venue && venue.name, record && record.byes ? `${record.byes} bye${record.byes > 1 ? 's' : ''}` : null]
              .filter(Boolean).join(' · ')}
          </div>
        </section>

        {live && (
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
          <ul className="games">
            {rows.map((r) => (r.bye ? (
              <li key={`bye${r.round}`} className="game">
                <span className="game_badge">{r.round}</span>
                <span className="game_main"><span className="game_name">Bye</span></span>
                {live && <button type="button" className="link" onClick={() => removeBye(r.round)}>Remove</button>}
              </li>
            ) : (
              <GameRow key={r.game.id} game={r.game} badge={r.game.round ?? '?'} href={href(r.game)} />
            )))}
          </ul>
        </section>

        {side.length > 0 && (
          <section>
            <h2 className="section_title">Casual games (not in the record)</h2>
            <ul className="games">
              {side.map((g) => <GameRow key={g.id} game={g} badge="C" href={href(g)} />)}
            </ul>
          </section>
        )}

        {live && (
          <section className="card finish">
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
        {!editable && <p className="empty center">Imported from One Piece Trends: view only.</p>}
      </main>
    </>
  );
}
