import { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { COLORS } from '@/lib/theme'

export interface MapMarkerItem {
  id?: string
  lat: number
  lng: number
  color: string
  radius?: number
  title: string
  subtitle?: string
  labelNumber?: number
}

export interface MapPolylineItem {
  points: [number, number][]
  color: string
  weight?: number
  dashArray?: string
  opacity?: number
}

export interface MapCircleItem {
  lat: number
  lng: number
  radiusMeters: number
  color: string
  title?: string
}

interface GoaLeafletMapProps {
  center?: [number, number]
  zoom?: number
  height?: number
  markers?: MapMarkerItem[]
  heatPoints?: [number, number, number][]
  polylines?: MapPolylineItem[]
  circles?: MapCircleItem[]
  fitBounds?: boolean
  onMapTap?: (lat: number, lng: number) => void
  onMarkerPress?: (id: string) => void
}

export default function GoaLeafletMap({
  center = [15.4909, 73.8278],
  zoom = 11,
  height = 360,
  markers = [],
  heatPoints = [],
  polylines = [],
  circles = [],
  fitBounds = false,
  onMapTap,
  onMarkerPress,
}: GoaLeafletMapProps) {
  const payloadJson = useMemo(
    () =>
      JSON.stringify({
        center,
        zoom,
        markers: markers.slice(0, 450),
        heatPoints: heatPoints.slice(0, 800),
        polylines,
        circles,
        fitBounds,
      }),
    [center, zoom, markers, heatPoints, polylines, circles, fitBounds],
  )

  const html = useMemo(
    () => `<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #0A0C10; }
    .num-pin { width: 22px; height: 22px; border-radius: 50%; border: 2px solid #0A0C10; color: #0A0C10;
      font: 700 11px system-ui, sans-serif; display: flex; align-items: center; justify-content: center;
      box-shadow: 0 1px 4px rgba(0,0,0,0.6); }
    .popup-btn { display: inline-block; margin-top: 6px; padding: 4px 8px; border-radius: 6px;
      background: #3B82F6; color: #fff; font-size: 11px; text-decoration: none; border: 0; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js"></script>
  <script>
    const cfg = ${payloadJson};
    const map = L.map('map', { zoomControl: true }).setView(cfg.center, cfg.zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    if (cfg.heatPoints.length && typeof L.heatLayer === 'function') {
      L.heatLayer(cfg.heatPoints, {
        radius: 24,
        blur: 18,
        maxZoom: 16,
        gradient: { 0.2: '#3fb950', 0.5: '#d29922', 0.8: '#f85149', 1.0: '#ff7b72' }
      }).addTo(map);
    }

    const boundsPts = [];
    cfg.circles.forEach(c => {
      L.circle([c.lat, c.lng], {
        radius: c.radiusMeters,
        color: c.color,
        fillColor: c.color,
        fillOpacity: 0.12,
        weight: 1.5,
        dashArray: '4 4'
      }).bindPopup(c.title || '').addTo(map);
      boundsPts.push([c.lat, c.lng]);
    });

    cfg.polylines.forEach(p => {
      L.polyline(p.points, {
        color: p.color,
        weight: p.weight || 4,
        opacity: p.opacity ?? 0.9,
        dashArray: p.dashArray
      }).addTo(map);
      p.points.forEach(pt => boundsPts.push(pt));
    });

    function esc(s) {
      return String(s || '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    }

    cfg.markers.forEach(m => {
      let layer;
      if (m.labelNumber != null) {
        const icon = L.divIcon({
          className: '',
          iconSize: [22, 22],
          iconAnchor: [11, 11],
          html: '<div class="num-pin" style="background:' + esc(m.color) + '">' + m.labelNumber + '</div>'
        });
        layer = L.marker([m.lat, m.lng], { icon });
      } else {
        layer = L.circleMarker([m.lat, m.lng], {
          radius: m.radius || 5,
          color: '#ffffff',
          weight: 1,
          fillColor: m.color,
          fillOpacity: 0.92
        });
      }
      const btn = m.id
        ? '<br/><button class="popup-btn" onclick="window.ReactNativeWebView.postMessage(JSON.stringify({type:\\'marker\\',id:\\'' + esc(m.id) + '\\'}))">Open Dossier →</button>'
        : '';
      layer.bindPopup('<div style="min-width:150px"><b>' + esc(m.title) + '</b><div style="font-size:11px;color:#475569;margin-top:2px">' + esc(m.subtitle) + '</div>' + btn + '</div>');
      layer.addTo(map);
      boundsPts.push([m.lat, m.lng]);
    });

    if (cfg.fitBounds && boundsPts.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPts), { padding: [32, 32], maxZoom: 14 });
    }

    map.on('click', function(e) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'tap', lat: e.latlng.lat, lng: e.latlng.lng }));
    });
  </script>
</body>
</html>`,
    [payloadJson],
  )

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data)
      if (msg.type === 'tap' && onMapTap) onMapTap(msg.lat, msg.lng)
      if (msg.type === 'marker' && msg.id && onMarkerPress) onMarkerPress(msg.id)
    } catch {
      // Ignore malformed WebView messages
    }
  }

  return (
    <View style={[styles.wrap, { height }]}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        style={styles.webview}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.bgPrimary,
  },
  webview: {
    flex: 1,
    backgroundColor: COLORS.bgPrimary,
  },
})
