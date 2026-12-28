import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import AppFinalClean from './AppFinalClean.tsx'

const root = document.getElementById('root')

if (!root) {
  throw new Error('Failed to find the root element')
}

createRoot(root).render(
  <StrictMode>
    <AppFinalClean />
  </StrictMode>,
)
