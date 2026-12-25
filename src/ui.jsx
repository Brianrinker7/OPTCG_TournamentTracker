import React from 'react';
import { useStore, sync } from './store';

export const go = (path) => { window.location.hash = path; };

// Segmented buttons. Optional fields can be cleared by tapping the chosen option again.
export function Seg({ label, options, value, onChange, optional = false, big = false }) {
  return (
    <div className="field">
      {label && <span className="label">{label}</span>}
      <div className={big ? 'seg seg_big' : 'seg'} role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            className={`seg_option${value === o.value ? ' is_on' : ''}${o.tone ? ` tone_${o.tone}` : ''}`}
            onClick={() => onChange(optional && value === o.value ? null : o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SyncBadge() {
  const { state, status } = useStore();
  const waiting = state.outbox.filter((e) => !e.error).length;
  const failed = state.outbox.length - waiting;
  let text = 'Synced';
  let tone = 'ok';
  if (status.authFailed) { text = 'Token refused'; tone = 'bad'; }
  else if (failed) { text = `${failed} failed`; tone = 'bad'; }
  else if (status.syncing && waiting) { text = `Saving ${waiting}…`; tone = 'wait'; }
  else if (waiting) { text = `${waiting} waiting${status.online ? '' : ' · offline'}`; tone = 'wait'; }
  else if (!status.online) { text = 'Offline'; tone = 'wait'; }
  else if (!status.lastSyncAt) { text = status.syncing ? 'Connecting…' : 'Not synced yet'; tone = 'wait'; }
  return (
    <button type="button" className={`badge badge_${tone}`} onClick={() => (failed || status.authFailed ? go('/settings') : sync())}>
      {text}
    </button>
  );
}

// `extra` sits next to the sync badge; `right` replaces it (the setup screen has nothing to sync yet).
export function TopBar({ title, back, right, extra }) {
  return (
    <header className="topbar">
      {back ? <a className="topbar_back" href={`#${back}`} aria-label="Back">‹</a> : <span className="topbar_logo">Merry</span>}
      {title && <h1 className="topbar_title">{title}</h1>}
      <span className="topbar_right">{right || <><SyncBadge />{extra}</>}</span>
    </header>
  );
}

export const formatDate = (d) => {
  if (!d) return '';
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export const recordText = (r) => (r ? `${r.w}–${r.l}${r.d ? `–${r.d}` : ''}` : '');

export const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

export const RESULT_LABEL = { win: 'Win', loss: 'Loss', draw: 'Draw' };
