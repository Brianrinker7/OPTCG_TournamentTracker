import React, { useMemo, useState } from 'react';
import { useStore, saveTournament, addVenue, allVenues, eventTitle, uuid, today } from '../store';
import { LeaderPicker } from '../leaders';
import { TopBar, go } from '../ui';

// Common types first; any type used before (or typed in under "Other…") joins the list.
const TYPES = ['Local', 'Store Treasure Cup', 'Store Championship', 'Regional', 'Extra Grand Battle'];
const NEW_VENUE = '__new__';
const OTHER_TYPE = '__other__';

const intOrNull = (v) => (v === '' || v == null ? null : Number.parseInt(v, 10));

// New event (id === undefined) or edit an existing one. Defaults come from the most recent event.
// The title is made from venue + type (eventTitle), so there's no name field.
// Possible rework (2026-12-25): defaulting My leader to the last event's leader. Brian is trying it out.
export default function EventForm({ id }) {
  const { state, boot } = useStore();
  const existing = id ? state.tournaments[id] : null;
  const events = useMemo(() => Object.values(state.tournaments).sort((a, b) => b.date.localeCompare(a.date)), [state.tournaments]);
  const last = events[0];
  const formats = (boot && boot.formats) || [];
  const venues = allVenues(state, boot);
  const types = [...new Set([...TYPES, ...events.map((t) => t.type).filter(Boolean)])];
  const myRecent = [...new Set(events.map((t) => t.myLeader).filter(Boolean))];

  const [f, setF] = useState(() => existing || {
    id: uuid(), title: '', date: today(), venueId: last ? last.venueId : null, type: 'Local',
    format: formats[0] ? formats[0].id : null, myLeader: last ? last.myLeader : null,
    playerCount: null, rounds: null, status: 'inProgress', placement: null, dropped: false, byes: [], notes: '',
  });
  const [newVenue, setNewVenue] = useState('');
  const [venueMode, setVenueMode] = useState(f.venueId || venues.length ? 'pick' : 'new');
  const [typeMode, setTypeMode] = useState('pick');
  const set = (patch) => setF((x) => ({ ...x, ...patch }));

  if (id && !existing) {
    return (<><TopBar back="/" /><main className="page"><p className="empty">That event isn’t on this phone.</p></main></>);
  }

  const typedVenue = newVenue.trim();
  const preview = venueMode === 'new'
    ? [typedVenue, f.type].filter(Boolean).join(' ')
    : eventTitle(f, venues);
  const canSave = Boolean(f.date && f.myLeader);

  const save = (e) => {
    e.preventDefault();
    if (!canSave) return;
    let venueId = f.venueId;
    if (venueMode === 'new' && typedVenue) venueId = addVenue(typedVenue); // queued before the event
    const t = saveTournament({ ...f, type: (f.type || '').trim() || null, venueId, title: preview || 'Event' });
    go(`/event/${t.id}`);
  };

  return (
    <>
      <TopBar back={existing ? `/event/${existing.id}` : '/'} title={existing ? 'Edit event' : 'New event'} />
      <main className="page">
        <form className="form" onSubmit={save}>
          <LeaderPicker label="My leader" value={f.myLeader} onChange={(v) => set({ myLeader: v })} suggestions={myRecent} required />

          <div className="field">
            <label className="label" htmlFor="ev_venue">Venue</label>
            {venueMode === 'pick' ? (
              <select
                id="ev_venue"
                className="input"
                value={f.venueId || ''}
                onChange={(e) => (e.target.value === NEW_VENUE ? setVenueMode('new') : set({ venueId: e.target.value || null }))}
              >
                <option value="">None</option>
                {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                <option value={NEW_VENUE}>+ New venue…</option>
              </select>
            ) : (
              <div className="inline">
                <input id="ev_venue" className="input" placeholder="Venue name" value={newVenue} onChange={(e) => setNewVenue(e.target.value)} />
                {venues.length > 0 && <button type="button" className="link" onClick={() => { setVenueMode('pick'); setNewVenue(''); }}>Pick existing</button>}
              </div>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor="ev_type">Type</label>
            {typeMode === 'pick' ? (
              <select
                id="ev_type"
                className="input"
                value={f.type || ''}
                onChange={(e) => (e.target.value === OTHER_TYPE ? (setTypeMode('new'), set({ type: '' })) : set({ type: e.target.value || null }))}
              >
                {types.map((x) => <option key={x} value={x}>{x}</option>)}
                <option value={OTHER_TYPE}>Other…</option>
              </select>
            ) : (
              <div className="inline">
                <input id="ev_type" className="input" placeholder="Event type, e.g. Sealed" maxLength={60} autoFocus
                  value={f.type || ''} onChange={(e) => set({ type: e.target.value })} />
                <button type="button" className="link" onClick={() => { setTypeMode('pick'); set({ type: 'Local' }); }}>Pick from list</button>
              </div>
            )}
            {preview && <span className="hint">Saved as “{preview}”</span>}
          </div>

          <div className="grid2">
            <div className="field">
              <label className="label" htmlFor="ev_date">Date</label>
              <input id="ev_date" type="date" className="input" value={f.date} onChange={(e) => set({ date: e.target.value })} required />
            </div>
            <div className="field">
              <label className="label" htmlFor="ev_format">Format</label>
              <select id="ev_format" className="input" value={f.format || ''} onChange={(e) => set({ format: e.target.value || null })}>
                <option value="">Unknown</option>
                {formats.map((x) => <option key={x.id} value={x.id}>{x.id}</option>)}
              </select>
            </div>
          </div>

          <div className="grid2">
            <div className="field">
              <label className="label" htmlFor="ev_players">Players</label>
              <input id="ev_players" type="number" inputMode="numeric" min="2" className="input" placeholder="Optional"
                value={f.playerCount ?? ''} onChange={(e) => set({ playerCount: intOrNull(e.target.value) })} />
            </div>
            <div className="field">
              <label className="label" htmlFor="ev_rounds">Swiss rounds</label>
              <input id="ev_rounds" type="number" inputMode="numeric" min="1" max="20" className="input" placeholder="Optional"
                value={f.rounds ?? ''} onChange={(e) => set({ rounds: intOrNull(e.target.value) })} />
            </div>
          </div>

          <div className="sticky_save">
            <button type="submit" className="btn btn_primary btn_block" disabled={!canSave}>
              {existing ? 'Save changes' : 'Start event'}
            </button>
          </div>
        </form>
      </main>
    </>
  );
}
