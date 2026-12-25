import React from 'react';

// Placeholder shell: proves the build + deploy pipeline (PLAN_tournament_tracker.md phase 2).
// The real screens (event list, event setup, round form, finish) and offline saving come next.
const App = () => (
  <main className="shell">
    <h1>Merry</h1>
    <p>One Piece TCG tournament tracker. Coming soon.</p>
    <p className="build">Build {__BUILD_TIME__}</p>
  </main>
);

export default App;
