import { useEffect, useMemo, useRef, useState } from 'react'
import type { GuideData, Region, Route, Stop } from '../entities/guide'
import { assetUrl, GuidePhoto, SourceLinks } from '../shared/ui/GuideMedia'
import { GuideMap } from './GuideMap'

interface RouteSectionProps {
  region?: Region
  data: GuideData
  linkedStop?: Stop
  onSelectRegion: (id: string) => void
}

export function RouteSection({ region, data, linkedStop, onSelectRegion }: RouteSectionProps) {
  const [routeId, setRouteId] = useState<string>()
  const routes = data.routes.filter((route) => route.regionId === region?.id)
  const route = routes.find(({ id }) => id === (routeId ?? linkedStop?.routeId)) ?? routes[0]
  const fallback = data.regions.find(({ id }) => data.routes.some(({ regionId }) => regionId === id))

  return (
    <>
      {region && data.regions.length < 2 && <p className="route-region">{region.name}</p>}
      {routes.length > 1 && (
        <label className="route-picker">
          Выберите маршрут
          <select value={route?.id} onChange={(event) => setRouteId(event.target.value)}>
            {routes.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
          </select>
        </label>
      )}
      {route ? (
        <Journey key={route.id} route={route} data={data} linkedStopId={linkedStop?.id} />
      ) : (
        <div className="empty-panel">
          <p>Для выбранной территории нет доступных маршрутов.</p>
          {fallback && (
            <button type="button" className="action" onClick={() => {
              document.getElementById('route')?.focus({ preventScroll: true })
              onSelectRegion(fallback.id)
            }}>
              Открыть маршрут · {fallback.name}
            </button>
          )}
        </div>
      )}
    </>
  )
}

function Journey({ route, data, linkedStopId }: { route: Route; data: GuideData; linkedStopId?: string }) {
  const stops = useMemo(() => data.stops.filter(({ routeId }) => routeId === route.id), [data.stops, route.id])
  const [index, setIndex] = useState(() => Math.max(0, stops.findIndex(({ id }) => id === linkedStopId)))
  const [playing, setPlaying] = useState(false)
  const journey = useRef<HTMLDivElement>(null)
  const selected = stops[index]
  const last = index === stops.length - 1
  const points = useMemo(() => stops.map((stop) => ({
    ...stop,
    number: stop.order,
    name: `${stop.order}. ${stop.name}`,
  })), [stops])

  useEffect(() => {
    if (!playing || last) {
      return
    }

    const timer = window.setTimeout(() => {
      setIndex(index + 1)
      if (index + 1 === stops.length - 1) {
        setPlaying(false)
      }
    }, 8000)

    function pauseWhenHidden() {
      if (document.hidden) {
        setPlaying(false)
      }
    }

    document.addEventListener('visibilitychange', pauseWhenHidden)
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        setPlaying(false)
      }
    })
    if (journey.current) {
      observer.observe(journey.current)
    }
    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', pauseWhenHidden)
    }
  }, [index, last, playing, stops.length])

  function goTo(next: number) {
    if (next >= 0 && next < stops.length) {
      setPlaying(false)
      setIndex(next)
    }
  }

  function togglePlayback() {
    if (!playing && last) {
      setIndex(0)
    }
    setPlaying(!playing)
  }

  return (
    <div className="journey" ref={journey}>
      <div className="route-intro">
        <h3>{route.title}</h3>
        <p className="route-mode">
          {route.demo && 'Демонстрационный маршрут · '}
          {route.mode === 'virtual' ? 'Виртуальное путешествие' : 'Маршрут для посещения'}
        </p>
        {route.description && <p>{route.description}</p>}
      </div>
      {selected ? (
        <>
          <div className="route-grid">
            <div className="route-map-panel">
              <GuideMap
                label="Карта остановок"
                points={points}
                selectedId={selected.id}
                connectPoints
                onSelect={(id) => goTo(stops.findIndex((stop) => stop.id === id))}
              />
              <p className="map-caption"><span className="line-key" aria-hidden="true" /> Пунктир показывает порядок остановок. Линии на карте условные.</p>
              <p className="region-jump"><a href="#stop-details">К карточке остановки ↓</a></p>
            </div>
            <div className="journey-card">
              <div className="journey-controls" aria-label="Управление маршрутом" role="group" onKeyDown={(event) => {
                if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                  event.preventDefault()
                  goTo(index + (event.key === 'ArrowLeft' ? -1 : 1))
                }
              }}>
                <button className="action" type="button" aria-disabled={index === 0} onClick={() => goTo(index - 1)}>← Назад</button>
                <button className="action" type="button" aria-disabled={last} onClick={() => goTo(index + 1)}>Далее →</button>
                <button className="action action-play" type="button" disabled={stops.length < 2} onClick={togglePlayback}>
                  {playing ? 'Пауза' : last ? 'Повторить автопоказ' : 'Автопоказ'}
                </button>
              </div>
              <p className="journey-progress" aria-live="polite">Остановка {index + 1} из {stops.length} · {selected.name}</p>
              <div className="journey-meter" role="progressbar" aria-valuemin={0} aria-valuemax={stops.length} aria-valuenow={index + 1} aria-label="Прогресс по маршруту">
                <span style={{ width: `${(index + 1) / stops.length * 100}%` }} />
              </div>
              <StopDetails stop={selected} data={data} />
            </div>
          </div>
          <div className="journey-stops" id="stop-list" tabIndex={-1}>
            <h4>Все остановки</h4>
            <ol className="selector-list stop-list">
              {stops.map((stop, stopIndex) => (
                <li key={stop.id} value={stop.order}>
                  <a
                    href="#stop-details"
                    aria-current={stop.id === selected.id ? 'step' : undefined}
                    aria-controls="stop-details"
                    onClick={() => goTo(stopIndex)}
                  >
                    <span className="stop-thumb">
                      {stop.image && <img src={assetUrl(stop.image)} alt="" width={240} height={150} loading="lazy" decoding="async" />}
                      <span className="point-number">{stop.order}</span>
                    </span>
                    <span className="stop-label">
                      <span className="stop-name">{stop.name}</span>
                      {stop.category && <span className="stop-category" aria-hidden="true">{stop.category}</span>}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </>
      ) : <p>Для этого маршрута нет доступных остановок.</p>}
      <SourceLinks ids={route.sourceIds} sources={data.sources} />
    </div>
  )
}

function StopDetails({ stop, data }: { stop: Stop; data: GuideData }) {
  const photo = data.media.find(({ path }) => path === stop.image)
  const description = stop.description || stop.summary

  return (
    <article id="stop-details" className="stop-details" tabIndex={-1} aria-labelledby="stop-title">
      <div className="stop-story" key={stop.id}>
        <h4 id="stop-title">{stop.order}. {stop.name}</h4>
        <p className="muted">
          {stop.category && `${stop.category} · `}
          {stop.latitude.toFixed(5)}°, {stop.longitude.toFixed(5)}°
        </p>
        {photo ? <GuidePhoto key={photo.id} media={photo} alt={stop.imageAlt} /> : <p className="photo-fallback">Фотография недоступна.</p>}
        {description && <p>{description}</p>}
        {(stop.regionalSignificance || stop.nationalSignificance || stop.transitionFromPrevious) && (
          <dl className="stop-context">
            {stop.regionalSignificance && (
              <div><dt>Для региона</dt><dd>{stop.regionalSignificance}</dd></div>
            )}
            {stop.nationalSignificance && (
              <div><dt>Для России</dt><dd>{stop.nationalSignificance}</dd></div>
            )}
            {stop.transitionFromPrevious && (
              <div><dt>Связь с предыдущей остановкой</dt><dd>{stop.transitionFromPrevious}</dd></div>
            )}
          </dl>
        )}
        {stop.audio && <audio controls preload="none" src={assetUrl(stop.audio)} aria-label={`Аудиогид · ${stop.name}`} />}
        <SourceLinks ids={stop.sourceIds} sources={data.sources} />
        <div className="stop-actions">
          <a href="#stop-list">К списку остановок ↓</a>
          <ShareStop id={stop.id} />
        </div>
      </div>
    </article>
  )
}

function ShareStop({ id }: { id: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
  const url = new URL(window.location.href)
  url.searchParams.set('stop', id)
  url.hash = 'stop-details'

  async function copy() {
    try {
      await navigator.clipboard.writeText(url.href)
      setStatus('copied')
    } catch {
      setStatus('manual')
    }
  }

  return (
    <div className="share-stop">
      <button className="text-button" type="button" onClick={() => void copy()}>Скопировать ссылку</button>
      <span className="share-status" role="status">{status === 'copied' ? 'Ссылка скопирована' : ''}</span>
      {status === 'manual' && <input readOnly value={url.href} aria-label="Ссылка на остановку" onFocus={(event) => event.target.select()} />}
    </div>
  )
}
