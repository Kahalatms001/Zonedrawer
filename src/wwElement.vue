<template>
  <div class="zone-drawer">
    <!-- Toolbar -->
    <div class="zone-drawer__toolbar" :style="{ background: content?.toolbarBg || '#ffffff' }">
      <button class="zone-drawer__btn" :style="drawBtnStyle" @click="startDrawing">
        {{ content?.drawButtonText || 'Draw Polygon' }}
      </button>
      <button class="zone-drawer__btn zone-drawer__btn--finish" :style="finishBtnStyle" @click="finishPolygon">
        {{ content?.finishButtonText || 'Finish Polygon' }}
      </button>
      <button class="zone-drawer__btn" :style="deleteBtnStyle" @click="deletePolygon">
        {{ content?.deleteButtonText || 'Delete' }}
      </button>
    </div>

    <!-- Map -->
    <div ref="mapContainer" class="zone-drawer__map">
      <div v-if="!content?.googleMapsApiKey" class="zone-drawer__no-key">
        <p>Add a Google Maps API key in the element settings to get started.</p>
      </div>
    </div>

    <!-- Status Bar -->
    <div
      class="zone-drawer__status"
      :style="{ background: content?.statusBarBg || '#ffffff', color: content?.statusTextColor || '#333333' }"
    >
      <strong>Status:</strong> {{ statusMessage }}
    </div>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'

export default {
  props: {
    content: { type: Object, required: true },
  },
  emits: ['trigger-event', 'update:content'],

  setup(props, { emit, expose }) {
    // ── DOM ref ──────────────────────────────────────────────────────────────
    const mapContainer = ref(null)

    // ── Reactive state (exposed as WeWeb variables) ─────────────────────────
    const mapReady = ref(false)
    const isDrawing = ref(false)
    const hasPolygon = ref(false)
    const geoJsonData = ref(null)
    const vertices = ref([])

    // ── Non-reactive map handles ─────────────────────────────────────────────
    let mapInstance = null
    let drawingPolyline = null
    let completedPolygon = null
    let clickListener = null
    let vertexMarkers = []
    let pathChangeListeners = []

    // ── Computed ─────────────────────────────────────────────────────────────
    const vertexCount = computed(() => vertices.value.length)

    const statusMessage = computed(() => {
      if (!props.content?.googleMapsApiKey) return 'Configure a Google Maps API key in the element settings.'
      if (!mapReady.value) return 'Loading map…'
      if (isDrawing.value && vertexCount.value === 0) return 'Click on the map to place the first point.'
      if (isDrawing.value && vertexCount.value === 1) return '1 point placed. Click 3 more to auto-finish.'
      if (isDrawing.value && vertexCount.value === 2) return '2 points placed. Click 2 more to auto-finish.'
      if (isDrawing.value && vertexCount.value === 3) return '3 points placed. Click 1 more to auto-finish, or click Finish Polygon now.'
      if (hasPolygon.value) return 'Polygon complete. Drag vertices or click an edge to add a point. Click Delete to remove.'
      return 'Ready. Click Draw Polygon to start.'
    })

    const borderRadius = computed(() => props.content?.buttonBorderRadius || '8px')
    const fontSize = computed(() => props.content?.buttonFontSize || '14px')
    const activeBg = computed(() => props.content?.activeButtonBg || '#1a73e8')
    const activeTextColor = computed(() => props.content?.activeButtonTextColor || '#ffffff')

    const drawBtnStyle = computed(() => ({
      borderRadius: borderRadius.value,
      fontSize: fontSize.value,
      opacity: !mapReady.value ? 0.5 : 1,
      cursor: !mapReady.value ? 'not-allowed' : 'pointer',
    }))

    const finishBtnStyle = computed(() => {
      const active = isDrawing.value && vertexCount.value >= 3
      return {
        borderRadius: borderRadius.value,
        fontSize: fontSize.value,
        backgroundColor: active ? activeBg.value : '#e8eaed',
        color: active ? activeTextColor.value : '#80868b',
        borderColor: active ? 'transparent' : '#dadce0',
        opacity: active ? 1 : 0.7,
        cursor: active ? 'pointer' : 'not-allowed',
      }
    })

    const deleteBtnStyle = computed(() => ({
      borderRadius: borderRadius.value,
      fontSize: fontSize.value,
    }))

    // ── WeWeb helpers ─────────────────────────────────────────────────────────
    /* wwEditor:start */
    function getWindow() { return wwLib?.getFrontWindow?.() ?? window }
    function getDocument() { return wwLib?.getFrontDocument?.() ?? document }
    /* wwEditor:end */

    // ── Google Maps loader ────────────────────────────────────────────────────
    async function loadGoogleMaps(apiKey) {
      const win = getWindow()
      const doc = getDocument()

      if (win.google?.maps?.Map) return win.google.maps
      if (win.__zoneDrawerMapsLoading) return win.__zoneDrawerMapsLoading

      win.__zoneDrawerMapsLoading = new Promise((resolve, reject) => {
        const cbName = `__zoneDrawerInit_${Date.now()}`
        win[cbName] = () => {
          resolve(win.google.maps)
          delete win[cbName]
          delete win.__zoneDrawerMapsLoading
        }
        const script = doc.createElement('script')
        const libraries = props.content?.mapId ? '&libraries=marker' : ''
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&loading=async${libraries}&callback=${cbName}`
        script.async = true
        script.defer = true
        script.onerror = () => {
          reject(new Error('[ZoneDrawer] Failed to load Google Maps API'))
          delete win.__zoneDrawerMapsLoading
        }
        doc.head.appendChild(script)
      })

      return win.__zoneDrawerMapsLoading
    }

    // ── Map init ──────────────────────────────────────────────────────────────
    async function initMap() {
      const apiKey = props.content?.googleMapsApiKey
      if (!apiKey || !mapContainer.value) return

      try {
        const gmaps = await loadGoogleMaps(apiKey)
        if (!mapContainer.value) return

        const mapOptions = {
          center: {
            lat: Number(props.content?.mapCenterLat ?? -28.0),
            lng: Number(props.content?.mapCenterLng ?? 153.4),
          },
          zoom: Number(props.content?.mapZoom ?? 10),
          mapTypeControl: false,
          fullscreenControl: false,
          streetViewControl: false,
        }
        // mapId is required for AdvancedMarkerElement
        if (props.content?.mapId) mapOptions.mapId = props.content.mapId
        mapInstance = new gmaps.Map(mapContainer.value, mapOptions)

        mapReady.value = true
      } catch (err) {
        console.error(err)
      }
    }

    // ── Vertex marker helpers ─────────────────────────────────────────────────
    function makeVertexPin(doc) {
      const strokeColor = props.content?.polygonStrokeColor || '#1a73e8'
      const el = doc.createElement('div')
      el.style.cssText = `
        width:14px;height:14px;border-radius:50%;
        background:#fff;border:2.5px solid ${strokeColor};
        cursor:grab;box-sizing:border-box;
      `
      return el
    }

    async function addVertexMarker(pt, idx) {
      const win = getWindow()
      const doc = getDocument()

      // Use AdvancedMarkerElement if mapId is configured, otherwise fall back
      if (props.content?.mapId && win.google?.maps?.marker?.AdvancedMarkerElement) {
        const { AdvancedMarkerElement } = win.google.maps.marker
        const marker = new AdvancedMarkerElement({
          map: mapInstance,
          position: pt,
          gmpDraggable: true,
          content: makeVertexPin(doc),
          zIndex: 3,
        })
        marker.addListener('drag', (e) => {
          const newPt = { lat: e.latLng.lat(), lng: e.latLng.lng() }
          const updated = [...vertices.value]
          updated[idx] = newPt
          vertices.value = updated
          drawingPolyline?.setPath(vertices.value.map(v => ({ lat: v.lat, lng: v.lng })))
        })
        vertexMarkers.push(marker)
      } else {
        // Legacy fallback (no mapId configured)
        const { maps } = win.google
        const marker = new maps.Marker({
          position: pt,
          map: mapInstance,
          draggable: true,
          cursor: 'grab',
          icon: {
            path: maps.SymbolPath.CIRCLE,
            scale: 6,
            fillColor: '#ffffff',
            fillOpacity: 1,
            strokeColor: props.content?.polygonStrokeColor || '#1a73e8',
            strokeWeight: 2.5,
          },
          zIndex: 3,
        })
        marker.addListener('drag', (e) => {
          const newPt = { lat: e.latLng.lat(), lng: e.latLng.lng() }
          const updated = [...vertices.value]
          updated[idx] = newPt
          vertices.value = updated
          drawingPolyline?.setPath(vertices.value.map(v => ({ lat: v.lat, lng: v.lng })))
        })
        vertexMarkers.push(marker)
      }
    }

    function cleanupVertexMarkers() {
      vertexMarkers.forEach(m => {
        if (typeof m.setMap === 'function') m.setMap(null) // legacy Marker
        else m.map = null                                   // AdvancedMarkerElement
      })
      vertexMarkers = []
    }

    // ── Path change listener cleanup ──────────────────────────────────────────
    function cleanupPathListeners() {
      const win = getWindow()
      const gmaps = win.google?.maps
      if (gmaps) pathChangeListeners.forEach(l => gmaps.event.removeListener(l))
      pathChangeListeners = []
    }

    // ── Map event listener cleanup ────────────────────────────────────────────
    function cleanupDrawingListeners() {
      const win = getWindow()
      const gmaps = win.google?.maps
      if (gmaps) {
        if (clickListener) { gmaps.event.removeListener(clickListener); clickListener = null }
      }
      if (drawingPolyline) { drawingPolyline.setMap(null); drawingPolyline = null }
      cleanupVertexMarkers()
    }

    // ── GeoJSON builder (also called when user edits the finished polygon) ────
    function buildAndEmitGeoJson(verts, isUpdate = false) {
      if (!verts?.length || verts.length < 3) return

      const ring = [
        ...verts.map(v => [v.lng, v.lat]),
        [verts[0].lng, verts[0].lat],
      ]

      const geoJson = {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
        properties: {
          vertexCount: verts.length,
          [isUpdate ? 'updatedAt' : 'createdAt']: new Date().toISOString(),
        },
      }

      geoJsonData.value = geoJson

      // Push output values into content so they are accessible in WeWeb formulas
      emit('update:content', {
        ...(props.content || {}),
        geoJsonOutput: geoJson,
        hasPolygonOutput: true,
        isDrawingOutput: false,
      })

      emit('trigger-event', {
        name: isUpdate ? 'polygonUpdated' : 'polygonComplete',
        event: { geoJson, coordinates: ring, vertexCount: verts.length },
      })
    }

    // ── Drawing ───────────────────────────────────────────────────────────────
    function startDrawing() {
      if (!mapInstance || !mapReady.value) return

      if (isDrawing.value) {
        cleanupDrawingListeners()
        vertices.value = []
        isDrawing.value = false
        emit('trigger-event', { name: 'drawingCancelled', event: {} })
      }

      cleanupPathListeners()
      if (completedPolygon) {
        completedPolygon.setMap(null)
        completedPolygon = null
        hasPolygon.value = false
        geoJsonData.value = null
      }

      const win = getWindow()
      const { maps } = win.google
      const strokeColor = props.content?.polygonStrokeColor || '#1a73e8'

      // clickable: false so clicks on the line reach the map listener, not the polyline
      drawingPolyline = new maps.Polyline({
        map: mapInstance,
        path: [],
        strokeColor,
        strokeWeight: 2,
        strokeOpacity: 1,
        clickable: false,
        zIndex: 1,
      })

      clickListener = mapInstance.addListener('click', (e) => {
        const pt = { lat: e.latLng.lat(), lng: e.latLng.lng() }
        const idx = vertices.value.length
        vertices.value = [...vertices.value, pt]
        drawingPolyline?.setPath(vertices.value.map(v => ({ lat: v.lat, lng: v.lng })))
        addVertexMarker(pt, idx)

        // Auto-close once the 4th point is placed
        if (vertices.value.length >= 4) {
          finishPolygon()
        }
      })

      vertices.value = []
      isDrawing.value = true
      emit('update:content', { ...(props.content || {}), isDrawingOutput: true })
      emit('trigger-event', { name: 'drawingStarted', event: {} })
    }

    function finishPolygon() {
      if (!isDrawing.value || vertexCount.value < 3) return

      cleanupDrawingListeners()

      const win = getWindow()
      const { maps } = win.google

      completedPolygon = new maps.Polygon({
        map: mapInstance,
        paths: vertices.value.map(v => ({ lat: v.lat, lng: v.lng })),
        fillColor: props.content?.polygonFillColor || '#4285F4',
        fillOpacity: Number(props.content?.polygonFillOpacity ?? 0.35),
        strokeColor: props.content?.polygonStrokeColor || '#1a73e8',
        strokeWeight: 2,
        strokeOpacity: 1,
        editable: true,
        clickable: true,
        zIndex: 1,
      })

      // Keep geoJsonData in sync as the user drags vertices on the finished polygon
      const path = completedPolygon.getPath()
      const onPathChange = () => {
        const verts = []
        path.forEach(ll => verts.push({ lat: ll.lat(), lng: ll.lng() }))
        vertices.value = verts
        buildAndEmitGeoJson(verts, true)
      }
      pathChangeListeners = [
        path.addListener('set_at', onPathChange),
        path.addListener('insert_at', onPathChange),
        path.addListener('remove_at', onPathChange),
      ]

      isDrawing.value = false
      hasPolygon.value = true
      buildAndEmitGeoJson(vertices.value, false)
    }

    function deletePolygon() {
      if (isDrawing.value) {
        cleanupDrawingListeners()
        isDrawing.value = false
        emit('trigger-event', { name: 'drawingCancelled', event: {} })
      }

      cleanupPathListeners()

      if (completedPolygon) {
        completedPolygon.setMap(null)
        completedPolygon = null
        hasPolygon.value = false
        geoJsonData.value = null
      }

      vertices.value = []
      emit('update:content', {
        ...(props.content || {}),
        geoJsonOutput: null,
        isDrawingOutput: false,
        hasPolygonOutput: false,
      })
      emit('trigger-event', { name: 'polygonDeleted', event: {} })
    }

    // ── Watchers ──────────────────────────────────────────────────────────────
    watch(() => props.content?.googleMapsApiKey, (newKey, oldKey) => {
      if (newKey && newKey !== oldKey) {
        deletePolygon()
        mapReady.value = false
        mapInstance = null
        initMap()
      }
    })

    watch(
      [() => props.content?.mapCenterLat, () => props.content?.mapCenterLng],
      ([lat, lng]) => {
        if (!mapInstance || lat == null || lng == null) return
        mapInstance.setCenter({ lat: Number(lat), lng: Number(lng) })
      }
    )

    watch(() => props.content?.mapZoom, (zoom) => {
      if (!mapInstance || zoom == null) return
      mapInstance.setZoom(Number(zoom))
    })

    watch(
      [() => props.content?.polygonFillColor, () => props.content?.polygonStrokeColor, () => props.content?.polygonFillOpacity],
      ([fill, stroke, opacity]) => {
        if (!completedPolygon) return
        completedPolygon.setOptions({
          fillColor: fill || '#4285F4',
          strokeColor: stroke || '#1a73e8',
          fillOpacity: Number(opacity ?? 0.35),
        })
      }
    )

    // ── Lifecycle ─────────────────────────────────────────────────────────────
    onMounted(() => { initMap() })

    onUnmounted(() => {
      cleanupDrawingListeners()
      cleanupPathListeners()
      if (completedPolygon) { completedPolygon.setMap(null); completedPolygon = null }
      mapInstance = null
    })

    // ── Expose to WeWeb formula editor ────────────────────────────────────────
    expose({ geoJsonData, isDrawing, hasPolygon, vertexCount })

    return {
      // template bindings
      mapContainer,
      isDrawing,
      hasPolygon,
      geoJsonData,
      vertexCount,
      mapReady,
      statusMessage,
      drawBtnStyle,
      finishBtnStyle,
      deleteBtnStyle,
      startDrawing,
      finishPolygon,
      deletePolygon,
    }
  },
}
</script>

<style lang="scss" scoped>
.zone-drawer {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  overflow: hidden;

  &__toolbar {
    display: flex;
    gap: 8px;
    padding: 6px 12px;
    border-bottom: 1px solid #e8eaed;
    flex-shrink: 0;
    flex-wrap: wrap;
    align-items: center;
  }

  &__btn {
    padding: 6px 18px;
    font-weight: 600;
    border: 1.5px solid #dadce0;
    background: #ffffff;
    color: #333333;
    border-radius: 8px;
    cursor: pointer;
    transition: background 0.15s ease, opacity 0.15s ease;
    white-space: nowrap;
    line-height: 1.4;

    &:hover {
      background: #f1f3f4;
    }

    &:active {
      background: #e8eaed;
    }
  }

  &__map {
    flex: 1;
    min-height: 200px;
    position: relative;
  }

  &__no-key {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f8f9fa;
    color: #5f6368;
    text-align: center;
    padding: 24px;

    p {
      max-width: 320px;
      font-size: 14px;
      line-height: 1.6;
      margin: 0;
    }
  }

  &__status {
    padding: 5px 12px;
    font-size: 13px;
    border-top: 1px solid #e8eaed;
    flex-shrink: 0;
    line-height: 1.5;
  }
}
</style>
