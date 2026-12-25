import React, { useEffect, useState } from 'react';
import { getToken } from './api';
import { sync, useStore } from './store';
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

export default function App() {
  const route = useRoute();
  const { boot } = useStore();
  useEffect(() => { sync(); }, []);

  if (!getToken() || !boot) return <Setup />;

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
