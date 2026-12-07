import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { RideItem } from '../types';

// Fix Leaflet default icon asset paths under Vite bundling using crisp SVG DivIcons
function createPinIcon(color: string, label: string) {
  return L.divIcon({
    className: 'ecoride-map-pin',
    html: `<div style="display:flex;align-items:center;gap:4px;transform:translate(-50%,-100%);">
      <div style="width:14px;height:14px;border-radius:9999px;background:${color};border:2px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>
      <span style="background:#ffffff;color:#1B241F;font-size:11px;font-weight:600;padding:2px 6px;border-radius:4px;border:1px solid #E2E7E3;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.12);">${label}</span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

interface LeafletRouteMapProps {
  rides?: RideItem[];
  selectedRide?: RideItem | null;
  onSelectRide?: (ride: RideItem) => void;
  pickMode?: 'start' | 'dest' | null;
  customStart?: { lat: number; lng: number; label: string };
  customDest?: { lat: number; lng: number; label: string };
  routeGeometry?: [number, number][];
  heightClass?: string;
  onMapClick?: (lat: number, lng: number) => void;
}

export default function LeafletRouteMap({
  rides = [],
  selectedRide = null,
  onSelectRide,
  pickMode = null,
  customStart,
  customDest,
  routeGeometry,
  heightClass = 'h-72',
  onMapClick,
}: LeafletRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [12.9507, 77.5848],
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (onMapClickRef.current) {
        onMapClickRef.current(
          Math.round(e.latlng.lat * 1000000) / 1000000,
          Math.round(e.latlng.lng * 1000000) / 1000000
        );
      }
    });

    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: L.LatLngExpression[] = [];

    if (customStart && customDest) {
      const startPt: L.LatLngExpression = [customStart.lat, customStart.lng];
      const destPt: L.LatLngExpression = [customDest.lat, customDest.lng];
      L.marker(startPt, { icon: createPinIcon('#1B7A4B', customStart.label || 'Pickup') }).addTo(group);
      L.marker(destPt, { icon: createPinIcon('#113C2A', customDest.label || 'Destination') }).addTo(group);

      if (routeGeometry && routeGeometry.length > 1) {
        L.polyline(routeGeometry, { color: '#113C2A', weight: 4, opacity: 0.9 }).addTo(group);
      } else {
        L.polyline([startPt, destPt], { color: '#1B7A4B', weight: 3, dashArray: '6 6', opacity: 0.85 }).addTo(group);
      }
      bounds.push(startPt, destPt);
    } else if (selectedRide) {
      const startPt: L.LatLngExpression = [selectedRide.startLat, selectedRide.startLng];
      const destPt: L.LatLngExpression = [selectedRide.destLat, selectedRide.destLng];
      L.marker(startPt, { icon: createPinIcon('#1B7A4B', selectedRide.startLocation) }).addTo(group);
      L.marker(destPt, { icon: createPinIcon('#113C2A', selectedRide.destination) }).addTo(group);
      L.polyline([startPt, destPt], {
        color: '#113C2A',
        weight: 3.5,
        dashArray: selectedRide.distanceSource === 'OSRM_ROUTED' ? undefined : '6 6',
      }).addTo(group);
      bounds.push(startPt, destPt);
    } else if (rides.length > 0) {
      for (const r of rides) {
        const startPt: L.LatLngExpression = [r.startLat, r.startLng];
        const destPt: L.LatLngExpression = [r.destLat, r.destLng];
        const marker = L.marker(startPt, {
          icon: createPinIcon('#1B7A4B', `${r.startLocation} (${r.availableSeats} left)`),
        }).addTo(group);
        marker.on('click', () => onSelectRide?.(r));
        L.polyline([startPt, destPt], { color: '#1B7A4B', weight: 2, opacity: 0.45, dashArray: '4 6' }).addTo(group);
        bounds.push(startPt, destPt);
      }
    }

    if (bounds.length >= 2) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 14 });
    }
  }, [rides, selectedRide, customStart, customDest, routeGeometry, onSelectRide]);

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-[#E2E7E3] bg-[#EEF2EF]">
      <div ref={containerRef} className={`w-full ${heightClass} ${pickMode ? 'cursor-crosshair' : ''}`} />
      {pickMode && (
        <div className="border-t border-[#E2E7E3] bg-white px-4 py-2 text-xs text-[#54645B]">
          Click anywhere on the OpenStreetMap canvas to set the{' '}
          <span className="font-semibold text-[#113C2A]">
            {pickMode === 'start' ? 'starting pickup point' : 'campus destination'}
          </span>
          .
        </div>
      )}
    </div>
  );
}
