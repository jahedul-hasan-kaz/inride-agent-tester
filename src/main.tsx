import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { EnvironmentProvider } from './hooks/useEnvironment'
import { ApiModeProvider } from './hooks/useApiMode'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ApiModeProvider>
        <EnvironmentProvider>
          <App />
        </EnvironmentProvider>
      </ApiModeProvider>
    </QueryClientProvider>
  </React.StrictMode>,
)
