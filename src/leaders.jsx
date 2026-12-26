import React, { useMemo, useState } from 'react';
import { useStore } from './store';

// Leader colors as stored in the backend's `leaders` collection ("RG" = red/green).
const COLORS = { R: 'Red', G: 'Green', U: 'Blue', P: 'Purple', B: 'Black', Y: 'Yellow' };
const COLOR_HEX = { R: '#d23b2f', G: '#2e8b4e', U: '#2a6fd1', P: '#7b3fb0', B: '#3a3a3a', Y: '#e8b923' };
const colorNames = (codes) => [...(codes || '')].map((c) => COLORS[c]).filter(Boolean);

export function useLeaders() {
  const { boot } = useStore();
  return useMemo(() => {
    const list = (boot && boot.leaders) || [];
    const byId = new Map(list.map((l) => [l.id, l]));
    return { list, byId };
  }, [boot]);
}

export const leaderName = (byId, id) => {
  const l = byId.get(id);
  return l ? l.shortName || l.title : id || 'No leader';
};

// Card art from the public Limitless card-image CDN (the main app's fallback source too). The CDN sends no CORS
// headers, so the service worker doesn't keep it (opaque copies eat storage quota); offline shows the color frame.
export const leaderImage = (id) => (id && /^[A-Z]+\d*-\d+$/.test(id)
  ? `https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/one-piece/${id.split('-')[0]}/${id}_EN.webp` : null);

// Square crop of the leader's art, framed in its colors (split for two-color leaders).
export function LeaderArt({ id, size = 'md' }) {
  const { byId } = useLeaders();
  const [failed, setFailed] = useState(false);
  const l = byId.get(id);
  const hex = [...((l && l.colors) || '')].map((c) => COLOR_HEX[c]).filter(Boolean);
  const frame = hex.length > 1 ? `linear-gradient(90deg, ${hex[0]} 50%, ${hex[1]} 50%)` : hex[0] || 'var(--line)';
  const src = leaderImage(id);
  return (
    <span className={`art art_${size}`} style={{ background: frame }} aria-hidden="true">
      <span className="art_inner">
        {src && !failed && <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />}
      </span>
    </span>
  );
}

export function LeaderLine({ id }) {
  const { byId } = useLeaders();
  const l = byId.get(id);
  return (
    <span className="leader">
      <span className="leader_dots" aria-hidden="true">
        {[...((l && l.colors) || '')].map((c, i) => <span key={i} className={`dot dot_${c}`} />)}
      </span>
      <span className="leader_text">
        <span className="leader_name">{l ? l.shortName || l.title : id}</span>
        <span className="leader_meta">{id}</span>
      </span>
    </span>
  );
}

// Every typed word must appear in the name, title, id or color; names that start with the query rank first,
// then newer sets.
function search(list, query) {
  const q = query.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const l of list) {
    const name = (l.shortName || l.title || '').toLowerCase();
    const hay = `${name} ${(l.title || '').toLowerCase()} ${l.id.toLowerCase()} ${colorNames(l.colors).join(' ').toLowerCase()}`;
    if (!words.every((w) => hay.includes(w))) continue;
    const rank = name.startsWith(q) ? 0 : (l.title || '').toLowerCase().startsWith(q) ? 1 : 2;
    scored.push([rank, l]);
  }
  return scored.sort((a, b) => a[0] - b[0] || b[1].id.localeCompare(a[1].id)).map((x) => x[1]);
}

// Picker: suggestions (recent leaders) first; typing searches every leader. Collapses to the chosen leader.
export function LeaderPicker({ label, value, onChange, suggestions = [], required = false }) {
  const { list, byId } = useLeaders();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(!value);
  const results = query.trim()
    ? search(list, query).slice(0, 30)
    : suggestions.map((id) => byId.get(id)).filter(Boolean).slice(0, 8); // 8 keeps Result on screen

  if (value && !open) {
    return (
      <div className="field">
        <span className="label">{label}</span>
        <button type="button" className="picked" onClick={() => setOpen(true)}>
          <LeaderLine id={value} />
          <span className="picked_change">Change</span>
        </button>
      </div>
    );
  }
  const pick = (id) => {
    onChange(id);
    setOpen(false);
    setQuery('');
  };
  return (
    <div className="field">
      <label className="label" htmlFor={`picker_${label}`}>
        {label}
        {required && <span className="required"> (required)</span>}
      </label>
      <input
        id={`picker_${label}`}
        type="search"
        className="input"
        placeholder="Search name, set or color"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
      />
      {!query.trim() && results.length > 0 && <div className="hint">Recent</div>}
      {query.trim() && results.length === 0 && <div className="hint">No leader matches “{query}”</div>}
      <ul className="leader_list">
        {results.map((l) => (
          <li key={l.id}>
            <button type="button" className={l.id === value ? 'leader_option is_selected' : 'leader_option'} onClick={() => pick(l.id)}>
              <LeaderLine id={l.id} />
            </button>
          </li>
        ))}
      </ul>
      {value && (
        <button type="button" className="link" onClick={() => setOpen(false)}>
          Close
        </button>
      )}
    </div>
  );
}
