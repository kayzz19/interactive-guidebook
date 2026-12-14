import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HomePage } from '../pages/HomePage'
import { guideConfig } from '../shared/config/guide'
import '../shared/styles/global.css'

document.title = `${guideConfig.title}: ${guideConfig.subtitle}`

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HomePage />
  </StrictMode>,
)
