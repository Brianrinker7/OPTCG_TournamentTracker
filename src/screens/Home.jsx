import React from 'react';
import { useStore, recordOf, uuid } from '../store';
import { useLeaders, leaderName } from '../leaders';
import { TopBar, go, formatDate, recordText, ordinal, RESULT_LABEL } from '../ui';

export default function Home() {
  const { state } = useStore();
  const { byId } = useLeaders();
  const events = Object.values(state.tournaments).sort((a, b) => b.date.localeCompare(a.date) || String(b.clientUpdatedAt).localeCompare(String(a.clientUpdatedAt)));
  const live = events.filter((t) => t.status === 'inProgress');
  const done = events.filter((t) => t.status !== 'inProgress');
  const casual = Object.values(state.games).filter((g) => !g.tournamentId)
    .sort((a, b) => String(b.playedAt).localeCompare(String(a.playedAt))).slice(0, 5);

  const row = (t) => {
    const r = recordOf(state, t);
    return (
      <li key={t.id}>
        <a className="row" href={`#/event/${t.id}`}>
          <span className="row_main">
            <span className="row_title">{t.title}</span>
            <span className="row_meta">{formatDate(t.date)} · {leaderName(byId, t.myLeader)}</span>
          </span>
          <span className="row_side">
            <span className="row_record">{recordText(r)}</span>
            {t.placement && <span className="row_meta">{ordinal(t.placement)}{t.playerCount ? ` of ${t.playerCount}` : ''}</span>}
          </span>
        </a>
      </li>
    );
  };

  return (
    <>
      <TopBar extra={<a className="icon_link" href="#/settings" aria-label="Settings">⚙</a>} />
      <main className="page">
        <div className="actions">
          <button type="button" className="btn btn_primary" onClick={() => go('/event/new')}>New event</button>
          <button type="button" className="btn" onClick={() => go(`/casual/${uuid()}`)}>Casual game</button>
        </div>

        {live.length > 0 && (
          <section>
            <h2 className="section_title">In progress</h2>
            <ul className="list">{live.map(row)}</ul>
          </section>
        )}

        <section>
          <h2 className="section_title">Events</h2>
          {done.length ? <ul className="list">{done.map(row)}</ul> : <p className="empty">No events yet.</p>}
        </section>

        {casual.length > 0 && (
          <section>
            <h2 className="section_title">Casual games</h2>
            <ul className="list">
              {casual.map((g) => (
                <li key={g.id}>
                  <a className="row" href={`#/casual/${g.id}`}>
                    <span className="row_main">
                      <span className="row_title">{leaderName(byId, g.myLeader)} vs {leaderName(byId, g.opponentLeader)}</span>
                      <span className="row_meta">{new Date(g.playedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                    </span>
                    <span className={`row_result result_${g.result}`}>{RESULT_LABEL[g.result]}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
