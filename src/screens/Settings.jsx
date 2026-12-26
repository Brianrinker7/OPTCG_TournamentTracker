import React, { useState } from 'react';
import { api, setToken, getToken, API_BASE, BUILT_IN_TOKEN } from '../api';
import { useStore, setBoot, sync, discardFailed, retryFailed, allTags, saveTag, newTagId } from '../store';
import { TopBar, go } from '../ui';

// Ask once for the backend token (ME_API_TOKEN) and check it by loading the bootstrap data.
function TokenForm({ onDone, cta }) {
  const [value, setValue] = useState('');
  const [state, setState] = useState({ busy: false, error: null });
  const submit = async (e) => {
    e.preventDefault();
    const token = value.trim();
    if (!token) return;
    setState({ busy: true, error: null });
    try {
      const boot = await api('GET', '/tracker/bootstrap', null, { token });
      setToken(token);
      setBoot(boot);
      setValue('');
      setState({ busy: false, error: null });
      sync({ force: true });
      onDone && onDone();
    } catch (err) {
      setState({ busy: false, error: err.status === 401 ? 'That token was refused.' : `${err.message}. The server may be waking up; try again in a minute.` });
    }
  };
  return (
    <form className="form" onSubmit={submit}>
      <div className="field">
        <label className="label" htmlFor="token">Access token</label>
        <input id="token" type="password" className="input" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      {state.error && <p className="error">{state.error}</p>}
      <button type="submit" className="btn btn_primary btn_block" disabled={!value.trim() || state.busy}>
        {state.busy ? 'Checking… (can take a minute)' : cta}
      </button>
    </form>
  );
}

// Round tags: rename (saves when you leave the field), hide from the round form, or add new ones. Hidden tags
// keep counting in stats for the games that already have them.
function TagEditor() {
  const { state, boot } = useStore();
  const tags = allTags(state, boot);
  const [label, setLabel] = useState('');
  const rename = (t, value) => {
    const v = value.trim();
    if (v && v !== t.label) saveTag({ ...t, label: v });
  };
  const add = (e) => {
    e.preventDefault();
    const v = label.trim();
    if (!v) return;
    if (!tags.some((t) => t.label.toLowerCase() === v.toLowerCase())) {
      saveTag({ tag: newTagId(v, new Set(tags.map((t) => t.tag))), label: v, custom: true });
    }
    setLabel('');
  };
  return (
    <section className="card">
      <h2 className="section_title">Round tags</h2>
      <ul className="tag_list">
        {tags.map((t) => (
          <li key={t.tag} className={t.hidden ? 'tag_row is_hidden' : 'tag_row'}>
            <input className="input" defaultValue={t.label} maxLength={40} aria-label={`Rename ${t.label}`}
              onBlur={(e) => rename(t, e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
            <button type="button" className="link" onClick={() => saveTag({ ...t, hidden: !t.hidden })}>
              {t.hidden ? 'Show' : 'Hide'}
            </button>
          </li>
        ))}
      </ul>
      <form className="inline tag_add" onSubmit={add}>
        <input className="input" placeholder="New tag" maxLength={40} value={label} onChange={(e) => setLabel(e.target.value)} />
        <button type="submit" className="btn" disabled={!label.trim()}>Add</button>
      </form>
    </section>
  );
}

export function Setup() {
  return (
    <>
      <TopBar right={<span />} />
      <main className="page">
        <h1 className="page_title">Welcome aboard</h1>
        <p>Merry logs tournament rounds and casual games, even without signal. Enter your access token once to connect it.</p>
        <TokenForm cta="Connect" onDone={() => go('/')} />
      </main>
    </>
  );
}

export default function Settings() {
  const { state, status, boot } = useStore();
  const failed = state.outbox.filter((e) => e.error);
  const waiting = state.outbox.length - failed.length;
  return (
    <>
      <TopBar back="/" title="Settings" />
      <main className="page">
        <section className="card">
          <h2 className="section_title">Sync</h2>
          <p className="row_meta">
            {waiting ? `${waiting} change${waiting > 1 ? 's' : ''} waiting to sync. ` : 'Everything on this phone is synced. '}
            {status.lastSyncAt ? `Last synced ${new Date(status.lastSyncAt).toLocaleTimeString()}.` : ''}
            {status.lastError ? ` Last problem: ${status.lastError}.` : ''}
          </p>
          <button type="button" className="btn btn_block" onClick={() => sync({ force: true })} disabled={status.syncing}>
            {status.syncing ? 'Syncing…' : 'Sync now'}
          </button>
        </section>

        {failed.length > 0 && (
          <section className="card">
            <h2 className="section_title">Failed to save</h2>
            <p className="row_meta">The server refused these changes. Fix the cause and retry, or discard them.</p>
            <ul className="list">
              {failed.map((e) => (
                <li key={e.path} className="row">
                  <span className="row_main">
                    <span className="row_title">{e.method} {e.path.split('/')[1]}</span>
                    <span className="row_meta">{e.error}</span>
                  </span>
                  <button type="button" className="link link_danger" onClick={() => discardFailed(e.path)}>Discard</button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn_block" onClick={retryFailed}>Retry all</button>
          </section>
        )}

        <TagEditor />

        <section className="card">
          <h2 className="section_title">{status.authFailed ? 'Token refused: enter it again' : 'Access token'}</h2>
          <p className="row_meta">
            {localStorage.getItem('merry.token') ? 'A token is saved on this phone.'
              : BUILT_IN_TOKEN ? 'Using the token built into this site (it is password-protected).' : 'No token saved.'}
          </p>
          <TokenForm cta="Replace token" />
        </section>

        <p className="build">
          Build {__BUILD_TIME__} · {new URL(API_BASE).host}
          {boot ? ` · ${boot.leaders.length} leaders cached` : ''}
        </p>
      </main>
    </>
  );
}
