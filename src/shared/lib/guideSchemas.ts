import type { Fact, Media, Person, Region, Route, Source, Stop } from '../../entities/guide'
import type { CsvSchema } from './csv'

function required(value: string) {
  if (!value) {
    throw new Error('обязательное поле')
  }
  return value
}

function optional(value: string) {
  return value || undefined
}

function sourceIds(value: string) {
  return value ? value.split('|').map((id) => required(id.trim())) : []
}

function webUrl(value: string) {
  try {
    const url = new URL(value)
    if (/^https?:\/\//i.test(value) && url.hostname) {
      return url.href
    }
  } catch {
    // Некорректный адрес получает ту же диагностику, что и неподдерживаемый протокол.
  }
  throw new Error('ожидается полный URL с протоколом HTTP или HTTPS')
}

function coordinate(limit: number) {
  return (value: string) => {
    const number = Number(value)
    if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value) || Math.abs(number) > limit) {
      throw new Error(`ожидается координата от ${-limit} до ${limit}`)
    }
    return number
  }
}

function imageDimension(value: string) {
  if (!value) {
    return undefined
  }
  const dimension = Number(value)
  if (!Number.isSafeInteger(dimension) || dimension < 1) {
    throw new Error('ожидается размер изображения в пикселях')
  }
  return dimension
}

const sourcedFields = { id: required, sourceIds }

export const regionSchema: CsvSchema<Region> = {
  ...sourcedFields,
  name: required,
  subjectName: required,
  slug: required,
  latitude: (value) => value ? coordinate(90)(value) : undefined,
  longitude: (value) => value ? coordinate(180)(value) : undefined,
  mapLabel: optional,
  summary: optional,
  geography: optional,
  climate: optional,
  resources: optional,
  economy: optional,
  population: optional,
  populationDate: optional,
  culture: optional,
  religion: optional,
  history: optional,
  significance: optional,
  image: optional,
}

export const routeSchema: CsvSchema<Route> = {
  ...sourcedFields,
  regionId: required,
  title: required,
  description: optional,
  theme: optional,
  demo(value) {
    if (value && value !== 'true' && value !== 'false') {
      throw new Error('ожидается true или false')
    }
    return value === 'true'
  },
  mode(value) {
    if (value !== 'virtual' && value !== 'physical') {
      throw new Error('ожидается virtual или physical')
    }
    return value
  },
}

export const stopSchema: CsvSchema<Stop> = {
  ...sourcedFields,
  routeId: required,
  regionId: required,
  order(value) {
    const order = Number(value)
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(order) || order < 1) {
      throw new Error('ожидается целый номер от 1')
    }
    return order
  },
  name: required,
  latitude: coordinate(90),
  longitude: coordinate(180),
  category: optional,
  summary: optional,
  description: optional,
  regionalSignificance: optional,
  nationalSignificance: optional,
  transitionFromPrevious: optional,
  image: optional,
  imageAlt: optional,
  audio: optional,
}

export const factSchema: CsvSchema<Fact> = {
  ...sourcedFields,
  regionId: required,
  label: required,
  value: required,
  unit: optional,
  asOf: optional,
}

export const personSchema: CsvSchema<Person> = {
  ...sourcedFields,
  regionId: required,
  name: required,
  years: optional,
  role: optional,
  biography: optional,
  regionalConnection: optional,
  image: optional,
}

export const sourceSchema: CsvSchema<Source> = {
  id: required,
  title: required,
  publisher: optional,
  url: webUrl,
  publishedAt: optional,
  accessedAt: optional,
}

export const mediaSchema: CsvSchema<Media> = {
  id: required,
  path: required,
  alt: required,
  author: required,
  license: required,
  sourceUrl: webUrl,
  licenseUrl: (value) => value ? webUrl(value) : undefined,
  width: imageDimension,
  height: imageDimension,
}
