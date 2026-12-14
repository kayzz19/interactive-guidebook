import type { Fact, GuideData, Media, Person, Region, Route, Source, Stop } from '../../entities/guide'
import { loadCsv } from './csv'
import type { CsvRecord } from './csv'
import {
  factSchema,
  mediaSchema,
  personSchema,
  regionSchema,
  routeSchema,
  sourceSchema,
  stopSchema,
} from './guideSchemas'

const minimumStops = 10

export async function loadGuide(signal: AbortSignal) {
  const [regions, routes, stops, facts, people, sources, media] = await Promise.all([
    loadCsv<Region>('regions.csv', regionSchema, signal, ['latitude', 'longitude', 'mapLabel']),
    loadCsv<Route>('routes.csv', routeSchema, signal, ['demo']),
    loadCsv<Stop>('stops.csv', stopSchema, signal),
    loadCsv<Fact>('facts.csv', factSchema, signal),
    loadCsv<Person>('people.csv', personSchema, signal),
    loadCsv<Source>('sources.csv', sourceSchema, signal),
    loadCsv<Media>('media.csv', mediaSchema, signal, ['licenseUrl', 'width', 'height']),
  ])
  const tables = [regions, routes, stops, facts, people, sources, media]
  const issues = tables.flatMap((table) => table.issues)
  const regionIds = new Set(regions.records.map(({ value }) => value.id))
  const sourceIds = new Set(sources.records.map(({ value }) => value.id))

  function checkSources(file: string, records: CsvRecord<{ sourceIds: string[] }>[]) {
    for (const { row, value } of records) {
      for (const id of value.sourceIds) {
        if (!sourceIds.has(id)) {
          issues.push(`${file}, запись ${row} — неизвестный источник «${id}».`)
        }
      }
    }
  }

  function withRegion<T extends { regionId: string }>(file: string, records: CsvRecord<T>[]) {
    return records.filter(({ row, value }) => {
      if (regionIds.has(value.regionId)) {
        return true
      }
      issues.push(`${file}, запись ${row} — неизвестный регион «${value.regionId}».`)
      return false
    })
  }

  checkSources('regions.csv', regions.records)
  checkSources('routes.csv', routes.records)
  checkSources('stops.csv', stops.records)
  checkSources('facts.csv', facts.records)
  checkSources('people.csv', people.records)

  for (const { row, value } of regions.records) {
    if ((value.latitude === undefined) !== (value.longitude === undefined)) {
      issues.push(`regions.csv, запись ${row} — для маркера нужны обе координаты.`)
    }
  }

  const validRoutes = withRegion('routes.csv', routes.records).map(({ value }) => value)
  const routesById = new Map(validRoutes.map((route) => [route.id, route]))
  const stopsByRoute = new Map<string, Map<number, Stop>>()

  for (const { row, value: stop } of stops.records) {
    const route = routesById.get(stop.routeId)
    if (!route || route.regionId !== stop.regionId) {
      issues.push(`stops.csv, запись ${row} — маршрут отсутствует или относится к другому региону.`)
      continue
    }

    const routeStops = stopsByRoute.get(route.id) ?? new Map<number, Stop>()
    if (routeStops.has(stop.order)) {
      issues.push(`stops.csv, запись ${row} — номер ${stop.order} уже используется в маршруте «${route.id}».`)
      continue
    }
    routeStops.set(stop.order, stop)
    stopsByRoute.set(route.id, routeStops)
  }

  const validStops = validRoutes.flatMap((route) => {
    const routeStops = [...(stopsByRoute.get(route.id)?.values() ?? [])]
      .sort((first, second) => first.order - second.order)

    if (!stops.unavailable && routeStops.length < minimumStops) {
      issues.push(`Маршрут «${route.title}» — добавлено ${routeStops.length} из минимум ${minimumStops} остановок.`)
    }
    if (routeStops.some((stop, index) => stop.order !== index + 1)) {
      issues.push(`Маршрут «${route.title}» — номера остановок должны идти подряд с 1.`)
    }
    return routeStops
  })

  const data: GuideData = {
    regions: regions.records.map(({ value }) => value),
    routes: validRoutes,
    stops: validStops,
    facts: withRegion('facts.csv', facts.records).map(({ value }) => value),
    people: withRegion('people.csv', people.records).map(({ value }) => value),
    sources: sources.records.map(({ value }) => value),
    media: media.records.map(({ value }) => value),
  }

  return { data, issues, unavailable: tables.every((table) => table.unavailable) }
}
