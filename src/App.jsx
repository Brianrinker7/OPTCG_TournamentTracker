import React, { useEffect, useState } from 'react';
import { getToken } from './api';
import { sync, useStore } from './store';
import { TopBar } from './ui';
import Home from './screens/Home';
import EventForm from './screens/EventForm';
import EventView from './screens/EventView';
import RoundForm from './screens/RoundForm';
import Settings, { Setup } from './screens/Settings';

// Hash routes, so the static host never needs rewrites:
//   #/  #/event/new  #/event/:id  #/event/:id/edit  #/event/:id/round/:gameId?r=N  #/casual/:gameId  #/settings
function useRoute() {
  const read = () => window.location.hash.slice(1) || '/';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

// First launch with a token but no cached data: load it (the server may need a minute to wake up).
function FirstLoad() {
  const { status } = useStore();
  return (
    <>
      <TopBar right={<span />} />
      <main className="page">
        <h1 className="page_title">Welcome aboard</h1>
        {status.syncing || !status.lastError
          ? <p>Loading leaders and events… The server can take a minute to wake up.</p>
          : (
            <>
              <p className="error">Couldn’t load: {status.lastError}.</p>
              <button type="button" className="btn btn_primary btn_block" onClick={() => sync({ force: true })}>Try again</button>
            </>
          )}
      </main>
    </>
  );
}

export default function App() {
  const route = useRoute();
  const { boot } = useStore();
  useEffect(() => { sync(); }, []);

  if (!getToken()) return <Setup />;
  if (!boot) return <FirstLoad />; // token built in (or saved) but nothing cached yet

  const [path, query = ''] = route.split('?');
  const params = new URLSearchParams(query);
  const parts = path.split('/').filter(Boolean);

  if (parts[0] === 'settings') return <Settings />;
  if (parts[0] === 'casual' && parts[1]) return <RoundForm key={parts[1]} gameId={parts[1]} />;
  if (parts[0] === 'event') {
    if (parts[1] === 'new') return <EventForm key="new" />;
    if (parts[2] === 'edit') return <EventForm key={`edit${parts[1]}`} id={parts[1]} />;
    if (parts[2] === 'round' && parts[3]) {
      return <RoundForm key={parts[3]} tournamentId={parts[1]} gameId={parts[3]} round={Number(params.get('r')) || null} />;
    }
    if (parts[1]) return <EventView key={parts[1]} id={parts[1]} />;
  }
  return <Home />;
}
