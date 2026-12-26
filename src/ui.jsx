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

// Shown only when something needs attention (waiting, offline, failed); all-synced lives in Settings.
export function SyncBadge() {
  const { state, status } = useStore();
  const waiting = state.outbox.filter((e) => !e.error).length;
  const failed = state.outbox.length - waiting;
  let text = null;
  let tone = 'wait';
  if (status.authFailed) { text = 'Token refused'; tone = 'bad'; }
  else if (failed) { text = `${failed} failed`; tone = 'bad'; }
  else if (status.syncing && waiting) { text = `Saving ${waiting}…`; tone = 'wait'; }
  else if (waiting) { text = `${waiting} waiting${status.online ? '' : ' · offline'}`; tone = 'wait'; }
  else if (!status.online) { text = 'Offline'; tone = 'wait'; }
  if (!text) return null;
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

// Small line icons for round rows.
export function NoteIcon({ title = 'Has notes' }) {
  return (
    <svg className="icon icon_note" viewBox="0 0 20 20" role="img" aria-label={title}>
      <title>{title}</title>
      <path d="M5 2.75h6.5L15.25 6.5v10.75H5z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M11.25 2.75V6.75h4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

// Won the dice roll: a lit die with pips; lost: an outline with one pip.
export function DiceIcon({ won }) {
  const title = won ? 'Won the dice roll' : 'Lost the dice roll';
  const pips = won ? [[6.5, 6.5], [13.5, 6.5], [6.5, 13.5], [13.5, 13.5]] : [[10, 10]];
  return (
    <svg className={`icon icon_dice${won ? ' is_won' : ''}`} viewBox="0 0 20 20" role="img" aria-label={title}>
      <title>{title}</title>
      <rect x="2.75" y="2.75" width="14.5" height="14.5" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {pips.map(([cx, cy]) => <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="1.4" fill="currentColor" />)}
    </svg>
  );
}

export const RESULT_LABEL = { win: 'Win', loss: 'Loss', draw: 'Draw' };
