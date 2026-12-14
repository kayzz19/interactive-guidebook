import { control, divIcon, latLngBounds, map, marker, polyline, tileLayer } from 'leaflet'
import type { LatLngTuple, Map as LeafletMap, Marker, Polyline } from 'leaflet'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import 'leaflet/dist/leaflet.css'

export interface MapPoint {
  id: string
  name: string
  number: number
  latitude: number
  longitude: number
}

interface GuideMapProps {
  label: string
  points: MapPoint[]
  selectedId?: string
  connectPoints?: boolean
  onSelect: (id: string) => void
}

function mapPositions(points: MapPoint[]): LatLngTuple[] {
  let previousLongitude = points[0]?.longitude ?? 0
  return points.map(({ latitude, longitude }) => {
    // Выбираем копию долготы, ближайшую к предыдущей точке.
    const wrapped = longitude + 360 * Math.round((previousLongitude - longitude) / 360)
    previousLongitude = wrapped
    return [latitude, wrapped]
  })
}

export function GuideMap({ label, points, selectedId, connectPoints = false, onSelect }: GuideMapProps) {
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const instance = useRef<LeafletMap | null>(null)
  const markers = useRef(new Map<string, Marker>())
  const progressLine = useRef<Polyline | null>(null)
  const lastSelected = useRef<string | undefined>(undefined)
  const [visible, setVisible] = useState(false)
  const [mapFailed, setMapFailed] = useState(false)
  const [tileError, setTileError] = useState(false)
  const [touchDevice] = useState(() => window.matchMedia('(pointer: coarse)').matches)
  const [mapControls, setMapControls] = useState(false)
  const interactionControl = useRef<HTMLButtonElement>(null)
  const selectPoint = useEffectEvent((id: string) => onSelect(id))

  useEffect(() => {
    const wrapper = frame.current
    const element = canvas.current
    if (!wrapper || !element) {
      return
    }

    let leaflet: LeafletMap | undefined
    let resize: ResizeObserver | undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        return
      }

      observer.disconnect()
      try {
        const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
        leaflet = map(element, {
          zoomControl: false,
          scrollWheelZoom: false,
          zoomAnimation: animate,
          fadeAnimation: animate,
          dragging: !touchDevice,
          touchZoom: !touchDevice,
          minZoom: 1,
          maxZoom: 18,
        })
        instance.current = leaflet
        leaflet.attributionControl?.setPrefix(false)
        control.zoom({ zoomInTitle: 'Приблизить', zoomOutTitle: 'Отдалить' }).addTo(leaflet)

        let failedTiles = 0
        tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxNativeZoom: 19,
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
          .on('loading', () => { failedTiles = 0 })
          .on('tileerror', () => {
            failedTiles += 1
            setTileError(true)
          })
          .on('load', () => setTileError(failedTiles > 0))
          .addTo(leaflet)

        const currentMap = leaflet
        resize = new ResizeObserver(() => currentMap.invalidateSize({ pan: false }))
        resize.observe(element)
        setVisible(true)
      } catch (error) {
        console.warn('Не удалось инициализировать карту.', error)
        leaflet?.remove()
        leaflet = undefined
        instance.current = null
        setMapFailed(true)
      }
    }, { rootMargin: '200px' })
    observer.observe(wrapper)

    return () => {
      observer.disconnect()
      resize?.disconnect()
      leaflet?.remove()
      instance.current = null
    }
  }, [touchDevice])

  useEffect(() => {
    const leaflet = instance.current
    if (!leaflet || !points.length) {
      return
    }

    const positions = mapPositions(points)
    leaflet.fitBounds(latLngBounds(positions), { padding: [28, 28], maxZoom: 11, animate: false })
    const line = connectPoints && positions.length > 1
      ? polyline(positions, { color: '#ff7765', dashArray: '7 7', weight: 3, interactive: false }).addTo(leaflet)
      : undefined
    const progress = line
      ? polyline([], { color: '#ffc0aa', weight: 4, interactive: false }).addTo(leaflet)
      : null
    progressLine.current = progress

    const pointMarkers = new Map<string, Marker>()
    points.forEach((point, index) => {
      const number = document.createElement('span')
      number.textContent = String(point.number)
      number.setAttribute('aria-hidden', 'true')

      const pin = marker(positions[index], {
        riseOnHover: true,
        icon: divIcon({
          className: 'map-pin',
          html: number,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
      }).on('click', () => selectPoint(point.id)).addTo(leaflet)
      if (!touchDevice) {
        const label = document.createElement('span')
        label.textContent = point.name
        pin.bindTooltip(label, { direction: 'top', offset: [0, -13] })
      }
      const element = pin.getElement()
      element?.setAttribute('aria-label', point.name)
      element?.addEventListener('keydown', (event) => {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault()
          event.stopPropagation()
          selectPoint(point.id)
        }
      })
      pointMarkers.set(point.id, pin)
    })

    markers.current = pointMarkers
    lastSelected.current = undefined

    return () => {
      line?.remove()
      progress?.remove()
      progressLine.current = null
      pointMarkers.forEach((pin) => pin.remove())
      markers.current.clear()
    }
  }, [visible, points, connectPoints, touchDevice])

  useEffect(() => {
    const currentMarkers = [...markers.current]
    for (const [id, pin] of currentMarkers) {
      const selected = id === selectedId
      pin.setZIndexOffset(selected ? 1000 : 0)
      const element = pin.getElement()
      element?.classList.toggle('map-pin-selected', selected)
      if (selected) {
        element?.setAttribute('aria-current', 'location')
      } else {
        element?.removeAttribute('aria-current')
      }
    }

    if (progressLine.current) {
      const end = currentMarkers.findIndex(([id]) => id === selectedId)
      const visited = end > 0 ? currentMarkers.slice(0, end + 1).map(([, pin]) => pin.getLatLng()) : []
      progressLine.current.setLatLngs(visited)
    }
    const leaflet = instance.current
    const selected = selectedId ? markers.current.get(selectedId) : undefined
    if (leaflet && selected && lastSelected.current !== undefined && lastSelected.current !== selectedId) {
      const position = selected.getLatLng()
      const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      leaflet.stop()
      if (connectPoints) {
        const zoom = Math.max(leaflet.getZoom(), 9)
        if (animate && leaflet.getZoom() === zoom && leaflet.getBounds().contains(position)) {
          leaflet.panTo(position, { duration: 0.4 })
        } else if (animate) {
          leaflet.flyTo(position, zoom, { duration: 0.65 })
        } else {
          leaflet.setView(position, zoom, { animate: false })
        }
      } else {
        leaflet.panInside(position, { padding: [24, 24], animate })
      }
    }

    lastSelected.current = selected ? selectedId : undefined
  }, [visible, points, connectPoints, selectedId])

  function showAll() {
    const leaflet = instance.current
    if (leaflet && points.length) {
      leaflet.stop()
      const bounds = latLngBounds(mapPositions(points))
      const options = { padding: [28, 28] as [number, number], maxZoom: 11 }
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        leaflet.fitBounds(bounds, { ...options, animate: false })
      } else {
        leaflet.flyToBounds(bounds, { ...options, duration: 0.55 })
      }
    }
  }

  function setTouchInteraction(enabled: boolean) {
    const leaflet = instance.current
    if (!leaflet) {
      return
    }

    if (enabled) {
      leaflet.dragging.enable()
      leaflet.touchZoom.enable()
    } else {
      leaflet.dragging.disable()
      leaflet.touchZoom.disable()
    }
    setMapControls(enabled)
  }

  return (
    <div ref={frame} className="map-frame" onKeyDown={(event) => {
      if (event.key === 'Escape' && mapControls) {
        setTouchInteraction(false)
        interactionControl.current?.focus()
      }
    }}>
      <div className="map-canvas" ref={canvas} role="region" aria-label={label} />
      {visible && !mapFailed && (
        <div className="map-actions">
          <button className="map-reset" type="button" onClick={showAll}>Показать все точки</button>
          {touchDevice && (
            <button type="button" ref={interactionControl} className="map-reset" aria-pressed={mapControls} onClick={() => setTouchInteraction(!mapControls)}>
              {mapControls ? 'Выйти из карты' : 'Управлять картой'}
            </button>
          )}
        </div>
      )}
      {mapFailed && <p className="map-message" role="status">Карта недоступна. Выберите точку из списка.</p>}
      {!mapFailed && tileError && <p className="map-message" role="status">Часть картографической подложки недоступна.</p>}
    </div>
  )
}
