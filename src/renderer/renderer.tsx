import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/source-sans-3';
import '@fontsource/cmu-serif/700.css';

import { createRoot } from 'react-dom/client';
import { loadStore } from './api';
import App from './App';

const root = createRoot(document.getElementById('root')!);

// The configuration is available synchronously from here on.
loadStore()
  .then(() => root.render(<App />))
  .catch((error: unknown) => {
    root.render(`Failed loading the configuration: ${String(error)}`);
  });
