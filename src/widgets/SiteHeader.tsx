import { useEffect, useState } from 'react'
import { guideConfig } from '../shared/config/guide'

const sections = [
  { id: 'guide', label: 'Путеводитель' },
  { id: 'route', label: 'Маршрут' },
  { id: 'sources', label: 'Источники' },
]

export function SiteHeader() {
  const [active, setActive] = useState<string>()

  useEffect(() => {
    const visible = new Set<string>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          visible.add(entry.target.id)
        } else {
          visible.delete(entry.target.id)
        }
      }
      setActive(sections.find(({ id }) => visible.has(id))?.id)
    }, { rootMargin: '-15% 0px -65% 0px' })

    for (const { id } of sections) {
      const section = document.getElementById(id)
      if (section) {
        observer.observe(section)
      }
    }

    return () => observer.disconnect()
  }, [])

  return (
    <header className="site-header">
      <div className="container header-inner">
        <a className="brand" href="#top"><span className="brand-mark" aria-hidden="true" />{guideConfig.title}</a>
        <nav aria-label="Основная навигация">
          <ul>
            {sections.map(({ id, label }) => (
              <li key={id}><a href={`#${id}`} aria-current={active === id ? 'location' : undefined}>{label}</a></li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}
