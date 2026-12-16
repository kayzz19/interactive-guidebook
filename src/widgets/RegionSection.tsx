import { useMemo, useState } from 'react'
import type { GuideData, Region } from '../entities/guide'
import { assetUrl, GuidePhoto, SourceLinks } from '../shared/ui/GuideMedia'
import { GuideMap } from './GuideMap'

interface RegionSectionProps {
  data: GuideData
  region?: Region
  onSelect: (id: string) => void
}

export function RegionSection({ data, region, onSelect }: RegionSectionProps) {
  const [view, setView] = useState<'map' | 'catalog'>('map')
  const [query, setQuery] = useState('')
  const points = useMemo(() => data.regions.flatMap((entry, index) => {
    if (entry.latitude === undefined || entry.longitude === undefined) {
      return []
    }

    return [{
      id: entry.id,
      name: entry.mapLabel ? `${entry.name} · ${entry.mapLabel}` : entry.name,
      number: index + 1,
      latitude: entry.latitude,
      longitude: entry.longitude,
    }]
  }), [data.regions])
  const facts = data.facts.filter(({ regionId }) => regionId === region?.id)
  const people = data.people.filter(({ regionId }) => regionId === region?.id)
  const photo = data.media.find(({ path }) => path === region?.image)
  const hasRoute = data.routes.some(({ regionId }) => regionId === region?.id)
  const search = query.trim().toLocaleLowerCase('ru')
  const matches = useMemo(() => data.regions.filter((entry) => (
    [entry.name, entry.subjectName, entry.mapLabel].some((value) => value?.toLocaleLowerCase('ru').includes(search))
  )), [data.regions, search])
  const visiblePoints = useMemo(() => points.filter((point) => (
    matches.some(({ id }) => id === point.id)
  )), [points, matches])
  const showMap = view === 'map' && points.length > 0
  const displayMap = showMap && visiblePoints.length > 0

  return (
    <>
      {data.regions.length ? (
        <>
          <div className="guide-toolbar">
            <label className="guide-search">
              <span className="visually-hidden">Поиск по территориям</span>
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти регион или город" />
            </label>
            {points.length > 0 && (
              <div role="group" aria-label="Вид путеводителя" className="view-switch">
                <button className="action" type="button" aria-pressed={showMap} onClick={() => setView('map')}>Карта</button>
                <button className="action" type="button" aria-pressed={!showMap} onClick={() => setView('catalog')}>Каталог</button>
              </div>
            )}
          </div>
          <div className={displayMap ? 'guide-grid' : 'guide-grid guide-grid-catalog'}>
            {displayMap && (
              <div className="guide-map-panel">
                <GuideMap label="Карта северных регионов" points={visiblePoints} selectedId={region?.id} onSelect={onSelect} />
                <p className="map-caption">На карте отмечены населённые пункты каждой территории.</p>
                {region && matches.includes(region) && (
                  <div className="map-selection">
                    <strong>{region.name}</strong>
                    <a href="#region-details">Читать о регионе ↓</a>
                    {hasRoute && <a href="#route">К маршруту ↗</a>}
                  </div>
                )}
              </div>
            )}
            <div>
              <p className="guide-count" role="status">{`Показано ${matches.length} из ${data.regions.length}`}</p>
              {matches.length > 0 ? (
                <ol className="selector-list region-list">
                  {matches.map((entry) => {
                    const media = data.media.find(({ path }) => path === entry.image)
                    const number = points.find((point) => point.id === entry.id)?.number
                    const selected = entry.id === region?.id
                    const card = (
                      <>
                        {media && <img src={assetUrl(media.path)} alt="" width={media.width} height={media.height} loading="lazy" decoding="async" />}
                        {number && displayMap && <span className="point-number">{number}</span>}
                        <span className="region-card-copy">
                          <strong>{entry.name}</strong>
                          {entry.mapLabel && <span>{entry.mapLabel}</span>}
                        </span>
                      </>
                    )
                    const attributes = {
                      className: 'region-card',
                      'aria-current': selected ? 'true' : undefined,
                      onClick: () => onSelect(entry.id),
                    } as const
                    return (
                      <li key={entry.id}>
                        {displayMap ? (
                          <button type="button" aria-controls="region-details" {...attributes}>{card}</button>
                        ) : (
                          <a href="#region-details" {...attributes}>{card}</a>
                        )}
                      </li>
                    )
                  })}
                </ol>
              ) : <p className="empty-panel">Территории по этому запросу не найдены.</p>}
            </div>
          </div>
        </>
      ) : <p>Не удалось загрузить список регионов.</p>}

      {region && (
        <article className="region-details" id="region-details" tabIndex={-1} aria-labelledby="region-title">
          <div className="region-lead">
            <div>
              <h3 id="region-title" aria-live="polite">{region.name}</h3>
              <div className="region-copy" key={region.id}>
                {region.subjectName !== region.name && <p className="muted">{region.subjectName}</p>}
                {region.summary && <p>{region.summary}</p>}
                {hasRoute && <p><a href="#route">Открыть маршрут по региону</a></p>}
              </div>
            </div>
            {photo && <GuidePhoto key={photo.id} media={photo} />}
          </div>
          <div className="topic-grid" key={region.id}>
            <details>
              <summary>География и климат</summary>
              <p>{region.geography ?? 'Описание географии недоступно.'}</p>
              {region.climate && <p>{region.climate}</p>}
            </details>
            <details>
              <summary>Природа и природные ресурсы</summary>
              <p>{region.resources ?? 'Сведения о природе и ресурсах недоступны.'}</p>
            </details>
            <details>
              <summary>Экономика, промышленность и транспорт</summary>
              <p>{region.economy ?? 'Сведения об экономике недоступны.'}</p>
            </details>
            <details>
              <summary>Население и коренные народы</summary>
              <p>{region.population ?? 'Сведения о населении недоступны.'}</p>
              {region.populationDate && <p className="muted">Дата данных — {region.populationDate}</p>}
            </details>
            <details>
              <summary>Культура, традиции и религия</summary>
              <p>{region.culture ?? 'Сведения о культуре недоступны.'}</p>
              {region.religion && <p>{region.religion}</p>}
            </details>
            <details>
              <summary>История освоения Севера</summary>
              <p>{region.history ?? 'Сведения об истории недоступны.'}</p>
            </details>
            <details>
              <summary>Выдающиеся жители и исследователи</summary>
              {people.length ? people.map((person) => (
                <div className="person" key={person.id}>
                  <h4>{person.name}{person.years && ` · ${person.years}`}</h4>
                  {person.role && <p>{person.role}</p>}
                  {person.biography && <p>{person.biography}</p>}
                  {person.regionalConnection && <p>{person.regionalConnection}</p>}
                  <SourceLinks ids={person.sourceIds} sources={data.sources} />
                </div>
              )) : <p>Биографии недоступны.</p>}
            </details>
            <details>
              <summary>Значение региона для России</summary>
              <p>{region.significance ?? 'Сведения о значении региона для России недоступны.'}</p>
            </details>
            {facts.length > 0 && (
              <details>
                <summary>Факты и даты</summary>
                <dl>
                  {facts.map((fact) => (
                    <div className="fact" key={fact.id}>
                      <dt>{fact.label}</dt>
                      <dd>{fact.value}{fact.unit && ` ${fact.unit}`}{fact.asOf && ` · ${fact.asOf}`}</dd>
                      <dd><SourceLinks ids={fact.sourceIds} sources={data.sources} /></dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
          </div>
          <SourceLinks ids={region.sourceIds} sources={data.sources} />
        </article>
      )}
    </>
  )
}
