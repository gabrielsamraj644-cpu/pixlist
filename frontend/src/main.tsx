import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './scale.css'
import './workbench.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
