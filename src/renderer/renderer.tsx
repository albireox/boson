import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/source-sans-3';
import '@fontsource/cmu-serif/700.css';

import { createRoot } from 'react-dom/client';
import { loadStore, watchKeywords } from './api';
import App from './App';

const root = createRoot(document.getElementById('root')!);

// The configuration is available synchronously from here on.
Promise.all([loadStore(), watchKeywords()])
  .then(() => root.render(<App />))
  .catch((error: unknown) => {
    root.render(`Failed loading the configuration: ${String(error)}`);
  });
