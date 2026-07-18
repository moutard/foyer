import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider } from 'antd';
import frFR from 'antd/locale/fr_FR';
import { App } from './App';
import { AuthProvider } from './context/AuthContext';
import { themeConfig } from './theme/tokens';
import { ACTIVE } from './theme/brand';
import '@fontsource-variable/inter';
import '@fontsource/cormorant-garamond/600.css';
import 'antd/dist/reset.css';
import './index.css';

// Brand-driven tab title + favicon (so switching ACTIVE flips everything).
document.title = `${ACTIVE.name} — Patrimoine`;
const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
if (favicon) {
  favicon.href = `/favicon-${ACTIVE.key}.svg`;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider theme={themeConfig} locale={frFR}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ConfigProvider>
  </StrictMode>,
);
