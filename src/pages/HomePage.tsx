import { useEffect, useLayoutEffect, useState } from 'react'
import { guideConfig } from '../shared/config/guide'
import { loadGuide } from '../shared/lib/loadGuide'
import { assetUrl, PhotoCredit } from '../shared/ui/GuideMedia'
import { RegionSection } from '../widgets/RegionSection'
import { RouteSection } from '../widgets/RouteSection'
import { SiteHeader } from '../widgets/SiteHeader'

type GuideResult = Awaited<ReturnType<typeof loadGuide>>
type GuideState = { status: 'loading' | 'error' } | { status: 'ready'; result: GuideResult }

export function HomePage() {
  const [state, setState] = useState<GuideState>({ status: 'loading' })
  const [regionId, setRegionId] = useState<string>()
  const [linkedStopId] = useState(() => new URLSearchParams(window.location.search).get('stop'))
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void loadGuide(controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) {
          setState({ status: 'ready', result })
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setState({ status: 'error' })
        }
      },
    )
    return () => controller.abort()
  }, [attempt])

  const result = state.status === 'ready' ? state.result : undefined
  const data = result?.data
  const linkedStop = data?.stops.find(({ id }) => id === linkedStopId)
  const activeRegionId = regionId ?? linkedStop?.regionId ?? guideConfig.mainRegionId
  const region = data?.regions.find(({ id }) => id === activeRegionId) ?? data?.regions[0]
  const heroPhoto = data?.media.find(({ id }) => id === 'kola-panorama')
  const dataUnavailable = state.status === 'error' || result?.unavailable === true
  const showEmptyState = state.status === 'ready' && !dataUnavailable

  useLayoutEffect(() => {
    if (showEmptyState) {
      // После загрузки разделы меняют высоту. Сохраняем переход по якорной ссылке.
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
    }
  }, [showEmptyState])

  function retry() {
    setState({ status: 'loading' })
    setAttempt((previous) => previous + 1)
  }

  return (
    <>
      <div id="top" tabIndex={-1} />
      <a className="skip-link" href="#main">К содержанию</a>
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        <section className="hero" aria-labelledby="home-title">
          <div className="container hero-content">
            <div className="hero-copy">
              <p className="hero-subtitle">{guideConfig.subtitle}</p>
              <h1 id="home-title">{guideConfig.title}</h1>
              <p className="hero-summary">Учебный путеводитель по природе, истории и культуре севера России.</p>
              <div className="hero-actions">
                <a className="button-link" href="#guide">Открыть путеводитель <span aria-hidden="true">↓</span></a>
                <a className="button-link button-link-secondary" href="#route">Перейти к маршруту <span aria-hidden="true">↗</span></a>
              </div>
            </div>
            {heroPhoto && (
              <figure className="hero-figure">
                <img className="hero-photo" src={assetUrl(heroPhoto.path)} alt={heroPhoto.alt} width={heroPhoto.width} height={heroPhoto.height} fetchPriority="high" />
                <figcaption className="hero-credit">
                  <span>Кольский залив</span>
                  <span><PhotoCredit media={heroPhoto} /></span>
                </figcaption>
              </figure>
            )}
            {data && !dataUnavailable && data.routes.length > 0 && (
              <dl className="hero-index">
                <div><dt>Территории</dt><dd>{data.regions.length}</dd></div>
                <div><dt>Маршруты</dt><dd>{data.routes.length}</dd></div>
                <div><dt>Остановки</dt><dd>{data.stops.length}</dd></div>
              </dl>
            )}
          </div>
        </section>

        <div className="container content">
          <div aria-live="polite">
            {state.status === 'loading' && <p>Загружаем данные путеводителя…</p>}
            {dataUnavailable && <p>Не удалось загрузить данные.</p>}
          </div>
          {dataUnavailable && <button className="action" type="button" onClick={retry}>Повторить загрузку</button>}
          {result && result.issues.length > 0 && (
            <details className="data-notice">
              <summary>Замечания к данным ({result.issues.length})</summary>
              <ul>
                {result.issues.map((issue, index) => <li key={index}>{issue}</li>)}
              </ul>
            </details>
          )}

          <section id="guide" tabIndex={-1} aria-labelledby="guide-title">
            <h2 id="guide-title">Путеводитель</h2>
            {data && !dataUnavailable && (
              <RegionSection data={data} region={region} onSelect={setRegionId} />
            )}
          </section>
          <section id="route" tabIndex={-1} aria-labelledby="route-title">
            <h2 id="route-title">Маршрут</h2>
            {data && !dataUnavailable && (
              <>
                {data.regions.length > 1 && (
                  <label className="route-picker">
                    Территория
                    <select value={region?.id ?? ''} onChange={(event) => setRegionId(event.target.value)}>
                      {data.regions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                    </select>
                  </label>
                )}
                <RouteSection key={region?.id} region={region} data={data} linkedStop={linkedStop} onSelectRegion={setRegionId} />
              </>
            )}
          </section>

          <section id="sources" tabIndex={-1} aria-labelledby="sources-title">
            <h2 id="sources-title">Источники</h2>
            {data?.sources.length ? (
              <details className="media-sources">
                <summary>Публикации и картографические данные ({data.sources.length})</summary>
                <ul className="source-list">
                  {data.sources.map((source) => (
                    <li key={source.id}>
                      <a href={source.url}>{source.title}</a>
                      {source.publisher && <span> · {source.publisher}</span>}
                    </li>
                  ))}
                </ul>
              </details>
            ) : showEmptyState && <p>Публикации и сведения об авторах фотографий появятся вместе с материалами.</p>}
            {!!data?.media.length && (
              <details className="media-sources" id="photo-sources">
                <summary>Авторство фотографий</summary>
                <p>Фотографии уменьшены и преобразованы в WebP с сохранением указанных лицензий.</p>
                <ul className="source-list">
                  {data.media.map((photo) => (
                    <li key={photo.id}>
                      {photo.alt} · <PhotoCredit media={photo} />
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        </div>
      </main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <span>{guideConfig.title} · Учебный проект</span>
          <a href="#top">Наверх ↑</a>
        </div>
      </footer>
    </>
  )
}
