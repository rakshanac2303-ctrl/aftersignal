import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { CATEGORY_MAP, getPriorityColors, STATUS_CONFIG } from '../constants/categories';

/**
 * Custom Leaflet Canvas layer for rendering smooth civic problem density heatmaps
 * without external CommonJS plugin dependencies.
 */
class CivicHeatLayer extends L.Layer {
  constructor(points = []) {
    super();
    this._points = points;
    this._canvas = null;
  }

  setPoints(points) {
    this._points = points || [];
    this._redraw();
  }

  onAdd(map) {
    this._map = map;
    const canvas = L.DomUtil.create('canvas', 'leaflet-heat-layer');
    canvas.style.position = 'absolute';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '250';
    this._canvas = canvas;

    map.getPanes().overlayPane.appendChild(canvas);
    map.on('moveend zoomend resize', this._reset, this);
    this._reset();
  }

  onRemove(map) {
    if (this._canvas && this._canvas.parentNode) {
      this._canvas.parentNode.removeChild(this._canvas);
    }
    map.off('moveend zoomend resize', this._reset, this);
  }

  _reset = () => {
    if (!this._map || !this._canvas) return;
    const size = this._map.getSize();
    const topLeft = this._map.containerPointToLayerPoint([0, 0]);
    L.DomUtil.setPosition(this._canvas, topLeft);
    this._canvas.width = size.x;
    this._canvas.height = size.y;
    this._redraw();
  };

  _redraw() {
    if (!this._map || !this._canvas) return;
    const ctx = this._canvas.getContext('2d');
    const { width, height } = this._canvas;
    ctx.clearRect(0, 0, width, height);
    if (!this._points.length) return;

    const zoom = this._map.getZoom();
    const baseRadius = Math.max(28, Math.min(72, zoom * 3.8));

    // Step 1: accumulate grayscale intensity alpha
    for (const pt of this._points) {
      const p = this._map.latLngToContainerPoint([pt.latitude, pt.longitude]);
      if (p.x < -baseRadius || p.y < -baseRadius || p.x > width + baseRadius || p.y > height + baseRadius) {
        continue;
      }
      const weight = Math.min(1, Math.max(0.25, pt.intensity ?? pt.priority_score / 100));
      const radius = baseRadius * (0.85 + Math.min(0.7, (pt.report_count || 1) * 0.14));

      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
      grad.addColorStop(0, `rgba(0, 0, 0, ${0.75 * weight})`);
      grad.addColorStop(0.5, `rgba(0, 0, 0, ${0.35 * weight})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Step 2: colorize alpha channel into thermal civic gradient
    const img = ctx.getImageData(0, 0, width, height);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha === 0) continue;
      const t = alpha / 255;
      let r = 0;
      let g = 0;
      let b = 0;
      if (t < 0.33) {
        // cyan -> emerald
        const k = t / 0.33;
        r = Math.round(14 + k * 20);
        g = Math.round(165 + k * 55);
        b = Math.round(233 - k * 100);
      } else if (t < 0.66) {
        // amber -> orange
        const k = (t - 0.33) / 0.33;
        r = Math.round(234 + k * 15);
        g = Math.round(195 - k * 80);
        b = Math.round(40 - k * 25);
      } else {
        // orange -> crimson
        const k = (t - 0.66) / 0.34;
        r = Math.round(249 - k * 5);
        g = Math.round(115 - k * 75);
        b = Math.round(22 + k * 45);
      }
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = Math.min(205, Math.round(alpha * 0.92));
    }
    ctx.putImageData(img, 0, 0);
  }
}

export default function CivicMap({
  points = [],
  center = [12.9716, 77.6146],
  zoom = 13,
  heightClass = 'h-[520px]',
  showHeatmap = true,
  showMarkers = true,
  onSelectIncident,
  pickerMode = false,
  selectedPosition = null,
  onPickPosition,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const heatLayerRef = useRef(null);
  const markerLayerRef = useRef(null);
  const pickerMarkerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const heatLayer = new CivicHeatLayer([]);
    const markerLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    heatLayerRef.current = heatLayer;
    markerLayerRef.current = markerLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      heatLayerRef.current = null;
      markerLayerRef.current = null;
      pickerMarkerRef.current = null;
    };
  }, []);

  // Update click handler for pickerMode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e) => {
      if (pickerMode && onPickPosition) {
        onPickPosition({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    };
    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [pickerMode, onPickPosition]);

  // Update picker pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pickerMarkerRef.current) {
      map.removeLayer(pickerMarkerRef.current);
      pickerMarkerRef.current = null;
    }

    if (pickerMode && selectedPosition) {
      const pin = L.circleMarker([selectedPosition.lat, selectedPosition.lng], {
        radius: 10,
        color: '#22d3ee',
        weight: 3,
        fillColor: '#06b6d4',
        fillOpacity: 0.9,
      }).addTo(map);

      const halo = L.circle([selectedPosition.lat, selectedPosition.lng], {
        radius: 120,
        color: '#22d3ee',
        weight: 1,
        dashArray: '4 4',
        fillColor: '#06b6d4',
        fillOpacity: 0.08,
      }).addTo(map);

      pickerMarkerRef.current = L.layerGroup([pin, halo]).addTo(map);
    }
  }, [pickerMode, selectedPosition]);

  // Update heatmap + markers
  useEffect(() => {
    const map = mapRef.current;
    const heatLayer = heatLayerRef.current;
    const markerLayer = markerLayerRef.current;
    if (!map || !heatLayer || !markerLayer) return;

    if (showHeatmap) {
      if (!map.hasLayer(heatLayer)) heatLayer.addTo(map);
      heatLayer.setPoints(points);
    } else if (map.hasLayer(heatLayer)) {
      map.removeLayer(heatLayer);
    }

    markerLayer.clearLayers();
    if (showMarkers) {
      points.forEach((pt) => {
        const pColors = getPriorityColors(pt.priority_score);
        const cat = CATEGORY_MAP[pt.category] || { label: pt.category };
        const st = STATUS_CONFIG[pt.status] || { label: pt.status };
        const radius = Math.min(16, 7 + (pt.report_count || 1) * 1.6);

        const marker = L.circleMarker([pt.latitude, pt.longitude], {
          radius,
          color: '#0f172a',
          weight: 2,
          fillColor: pColors.hex,
          fillOpacity: pt.status === 'verified_resolved' ? 0.55 : 0.92,
        });

        marker.bindPopup(
          `<div style="min-width:210px;font-family:Inter,sans-serif">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong style="color:#38bdf8;font-size:12px;">${pt.code}</strong>
              <span style="font-size:11px;padding:2px 6px;border-radius:999px;background:${pColors.hex}22;color:${pColors.hex};font-weight:600;">
                Priority ${Math.round(pt.priority_score)}
              </span>
            </div>
            <div style="font-weight:600;font-size:13px;color:#f8fafc;margin-bottom:4px;">${pt.title}</div>
            <div style="font-size:11px;color:#94a3b8;margin-bottom:6px;">${cat.label} • ${st.label}</div>
            <div style="font-size:11px;color:#cbd5e1;">${pt.address_label || ''}</div>
            <div style="font-size:11px;color:#a5b4fc;margin-top:4px;">${pt.report_count} consolidated report(s)</div>
          </div>`
        );

        marker.on('click', () => {
          if (onSelectIncident && !pickerMode) {
            onSelectIncident(pt.id);
          }
        });

        marker.addTo(markerLayer);
      });
    }
  }, [points, showHeatmap, showMarkers, onSelectIncident, pickerMode]);

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-800 ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full" />
      {pickerMode && (
        <div className="pointer-events-none absolute left-3 top-3 z-[400] rounded-lg border border-cyan-500/40 bg-slate-950/90 px-3 py-1.5 text-xs font-medium text-cyan-300 shadow-lg">
          Click anywhere on the map to pin the issue location (120m duplicate check radius shown)
        </div>
      )}
    </div>
  );
}
