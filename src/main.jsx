import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { StoreProvider } from './lib/store.jsx'
import { UploadProvider } from './lib/uploads.jsx'
import { ErrorBoundary } from './ui/ui.jsx'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <StoreProvider><UploadProvider><App /></UploadProvider></StoreProvider>
    </ErrorBoundary>
  </StrictMode>,
)
