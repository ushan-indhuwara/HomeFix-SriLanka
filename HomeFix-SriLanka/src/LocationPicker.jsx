import { useEffect, useRef, useState } from 'react'

const DEFAULT_CENTER = { latitude: 7.8731, longitude: 80.7718 }
const SRI_LANKA_BOUNDS = { minLatitude: 5.8, maxLatitude: 9.9, minLongitude: 79.5, maxLongitude: 82 }
const TILE_SIZE = 256
const DISTRICT_CENTERS = {
  Ampara: { latitude: 7.2917, longitude: 81.6722 },
  Anuradhapura: { latitude: 8.3114, longitude: 80.4037 },
  Badulla: { latitude: 6.9934, longitude: 81.055 },
  Batticaloa: { latitude: 7.7102, longitude: 81.6924 },
  Colombo: { latitude: 6.9271, longitude: 79.8612 },
  Galle: { latitude: 6.0535, longitude: 80.221 },
  Gampaha: { latitude: 7.0917, longitude: 79.9999 },
  Hambantota: { latitude: 6.1429, longitude: 81.1212 },
  Jaffna: { latitude: 9.6615, longitude: 80.0255 },
  Kalutara: { latitude: 6.5854, longitude: 79.9607 },
  Kandy: { latitude: 7.2906, longitude: 80.6337 },
  Kegalle: { latitude: 7.2513, longitude: 80.3464 },
  Kilinochchi: { latitude: 9.3803, longitude: 80.377 },
  Kurunegala: { latitude: 7.4863, longitude: 80.3623 },
  Mannar: { latitude: 8.981, longitude: 79.9044 },
  Matale: { latitude: 7.4675, longitude: 80.6234 },
  Matara: { latitude: 5.9549, longitude: 80.555 },
  Monaragala: { latitude: 6.8728, longitude: 81.3507 },
  Mullaitivu: { latitude: 9.2671, longitude: 80.8142 },
  'Nuwara Eliya': { latitude: 6.9497, longitude: 80.7891 },
  Polonnaruwa: { latitude: 7.9397, longitude: 81.0003 },
  Puttalam: { latitude: 8.0362, longitude: 79.8283 },
  Ratnapura: { latitude: 6.6828, longitude: 80.3992 },
  Trincomalee: { latitude: 8.5874, longitude: 81.2152 },
  Vavuniya: { latitude: 8.7514, longitude: 80.4971 },
}

function project({ latitude, longitude }, zoom) {
  const scale = TILE_SIZE * 2 ** zoom
  const sinLatitude = Math.sin((latitude * Math.PI) / 180)
  return {
    x: ((longitude + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sinLatitude) / (1 - sinLatitude)) / (4 * Math.PI)) * scale,
  }
}

function unproject({ x, y }, zoom) {
  const scale = TILE_SIZE * 2 ** zoom
  const longitude = (x / scale) * 360 - 180
  const latitudeRadians = Math.atan(Math.sinh(Math.PI - (2 * Math.PI * y) / scale))
  return { latitude: (latitudeRadians * 180) / Math.PI, longitude }
}

function isWithinSriLanka({ latitude, longitude }) {
  return (
    latitude >= SRI_LANKA_BOUNDS.minLatitude &&
    latitude <= SRI_LANKA_BOUNDS.maxLatitude &&
    longitude >= SRI_LANKA_BOUNDS.minLongitude &&
    longitude <= SRI_LANKA_BOUNDS.maxLongitude
  )
}

export default function LocationPicker({ value, district, city, onChange, onInvalid }) {
  const mapRef = useRef(null)
  const dragRef = useRef(null)
  const [size, setSize] = useState({ width: 800, height: 300 })
  const [view, setView] = useState({ center: DEFAULT_CENTER, zoom: 7, focusKey: '' })
  const focusKey = district ? `${district}:${city || ''}` : ''
  const activeView = focusKey && view.focusKey !== focusKey
    ? { center: DISTRICT_CENTERS[district] || DEFAULT_CENTER, zoom: 10, focusKey }
    : view

  useEffect(() => {
    const map = mapRef.current
    if (!map) return undefined

    let frame = 0
    const updateSize = () => {
      const width = map.clientWidth
      const height = map.clientHeight
      setSize((current) => (
        current.width === width && current.height === height
          ? current
          : { width, height }
      ))
    }
    const scheduleUpdate = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(updateSize)
    }
    const observer = new ResizeObserver(scheduleUpdate)
    observer.observe(map)
    scheduleUpdate()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])

  const centerPixel = project(activeView.center, activeView.zoom)
  const originX = centerPixel.x - size.width / 2
  const originY = centerPixel.y - size.height / 2
  const tileCount = 2 ** activeView.zoom
  const firstTileX = Math.floor(originX / TILE_SIZE)
  const lastTileX = Math.floor((originX + size.width) / TILE_SIZE)
  const firstTileY = Math.max(0, Math.floor(originY / TILE_SIZE))
  const lastTileY = Math.min(tileCount - 1, Math.floor((originY + size.height) / TILE_SIZE))
  const tiles = []

  for (let tileY = firstTileY; tileY <= lastTileY; tileY += 1) {
    for (let tileX = firstTileX; tileX <= lastTileX; tileX += 1) {
      const wrappedX = ((tileX % tileCount) + tileCount) % tileCount
      tiles.push(
        <img
          alt=""
          aria-hidden="true"
          className="location-map-tile"
          draggable="false"
          key={`${activeView.zoom}-${wrappedX}-${tileY}`}
          src={`https://${['a', 'b', 'c'][wrappedX % 3]}.tile.openstreetmap.org/${activeView.zoom}/${wrappedX}/${tileY}.png`}
          style={{
            left: tileX * TILE_SIZE - originX,
            top: tileY * TILE_SIZE - originY,
          }}
        />,
      )
    }
  }

  const markerPixel = value ? project(value, activeView.zoom) : null
  const markerPosition = markerPixel
    ? { left: markerPixel.x - originX, top: markerPixel.y - originY }
    : null

  function panToPointer(event, drag) {
    const center = project(drag.center, drag.zoom)
    const deltaX = event.clientX - drag.startX
    const deltaY = event.clientY - drag.startY
    setView({
      zoom: drag.zoom,
      focusKey: drag.focusKey,
      center: unproject({ x: center.x - deltaX, y: center.y - deltaY }, drag.zoom),
    })
  }

  function startDrag(event) {
    if (event.button !== 0 || event.target.closest('button')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      center: activeView.center,
      zoom: activeView.zoom,
      focusKey: activeView.focusKey,
      moved: false,
    }
  }

  function moveDrag(event) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    if (Math.abs(event.clientX - drag.startX) > 4 || Math.abs(event.clientY - drag.startY) > 4) {
      drag.moved = true
      panToPointer(event, drag)
    }
  }

  function finishDrag(event) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    if (drag.moved) return

    const bounds = event.currentTarget.getBoundingClientRect()
    const center = project(drag.center, drag.zoom)
    const coordinates = unproject({
      x: center.x + event.clientX - bounds.left - bounds.width / 2,
      y: center.y + event.clientY - bounds.top - bounds.height / 2,
    }, drag.zoom)

    if (!isWithinSriLanka(coordinates)) {
      onInvalid('Choose a point within Sri Lanka.')
      return
    }
    onInvalid('')
    setView({ center: coordinates, zoom: 14, focusKey })
    onChange(coordinates)
  }

  function zoomBy(amount) {
    setView({
      ...activeView,
      zoom: Math.min(18, Math.max(5, activeView.zoom + amount)),
      focusKey,
    })
  }

  function handleWheel(event) {
    event.preventDefault()
    zoomBy(event.deltaY < 0 ? 1 : -1)
  }

  return (
    <div className="location-map" aria-label="Select service location on map">
      <div
        ref={mapRef}
        className="location-map-canvas"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={finishDrag}
        onPointerCancel={() => { dragRef.current = null }}
        onWheel={handleWheel}
        role="application"
        aria-label="OpenStreetMap map. Click to set the service location, drag to move, and use plus or minus to zoom."
      >
        {tiles}
        {markerPosition ? <span className="location-map-marker" style={markerPosition} aria-hidden="true" /> : null}
        <div className="location-map-controls">
          <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1)}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => zoomBy(-1)}>−</button>
        </div>
        <span className="location-map-attribution">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors</span>
      </div>
    </div>
  )
}
