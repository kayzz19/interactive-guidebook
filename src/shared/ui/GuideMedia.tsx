import { useState } from 'react'
import type { Media, Source } from '../../entities/guide'

export function assetUrl(path: string) {
  return /^https:\/\//i.test(path) ? path : `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`
}

export function GuidePhoto({ media, alt }: { media: Media; alt?: string }) {
  const [unavailable, setUnavailable] = useState(false)

  if (unavailable) {
    return <p className="photo-fallback">Фотография недоступна.</p>
  }

  return (
    <figure className="guide-photo">
      <img
        src={assetUrl(media.path)}
        alt={alt || media.alt}
        width={media.width}
        height={media.height}
        loading="lazy"
        onError={() => setUnavailable(true)}
      />
      <figcaption><PhotoCredit media={media} /></figcaption>
    </figure>
  )
}

export function PhotoCredit({ media }: { media: Media }) {
  return (
    <>
      <a href={media.sourceUrl}>{media.author}</a> ·{' '}
      {media.licenseUrl ? <a href={media.licenseUrl}>{media.license}</a> : media.license}
    </>
  )
}

export function SourceLinks({ ids, sources }: { ids: string[]; sources: Source[] }) {
  const references = sources.filter((source) => ids.includes(source.id))
  if (!references.length) {
    return null
  }

  return (
    <ul className="reference-list" aria-label="Источники">
      {references.map((source) => <li key={source.id}><a href={source.url}>{source.title}</a></li>)}
    </ul>
  )
}
