import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/dm-sans/wght.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import RootRouter from './RootRouter';
import {initPWAInstallStore} from './services/pwaInstallStore';
import {initServiceWorker} from './services/pwaServiceWorker';
import './index.css';

initPWAInstallStore();
initServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootRouter />
  </StrictMode>,
);
