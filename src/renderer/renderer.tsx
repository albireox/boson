import '@fontsource/roboto/300.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';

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
