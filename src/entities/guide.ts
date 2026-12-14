interface SourcedRecord {
  id: string
  sourceIds: string[]
}

export interface Region extends SourcedRecord {
  name: string
  subjectName: string
  slug: string
  latitude?: number
  longitude?: number
  mapLabel?: string
  summary?: string
  geography?: string
  climate?: string
  resources?: string
  economy?: string
  population?: string
  populationDate?: string
  culture?: string
  religion?: string
  history?: string
  significance?: string
  image?: string
}

export interface Route extends SourcedRecord {
  regionId: string
  title: string
  description?: string
  theme?: string
  mode: 'virtual' | 'physical'
  demo?: boolean
}

export interface Stop extends SourcedRecord {
  routeId: string
  regionId: string
  order: number
  name: string
  latitude: number
  longitude: number
  category?: string
  summary?: string
  description?: string
  regionalSignificance?: string
  nationalSignificance?: string
  transitionFromPrevious?: string
  image?: string
  imageAlt?: string
  audio?: string
}

export interface Fact extends SourcedRecord {
  regionId: string
  label: string
  value: string
  unit?: string
  asOf?: string
}

export interface Person extends SourcedRecord {
  regionId: string
  name: string
  years?: string
  role?: string
  biography?: string
  regionalConnection?: string
  image?: string
}

export interface Source {
  id: string
  title: string
  publisher?: string
  url: string
  publishedAt?: string
  accessedAt?: string
}

export interface Media {
  id: string
  path: string
  alt: string
  author: string
  license: string
  sourceUrl: string
  licenseUrl?: string
  width?: number
  height?: number
}

export interface GuideData {
  regions: Region[]
  routes: Route[]
  stops: Stop[]
  facts: Fact[]
  people: Person[]
  sources: Source[]
  media: Media[]
}
