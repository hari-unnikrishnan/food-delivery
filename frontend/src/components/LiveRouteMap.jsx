import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Bike, LocateFixed, Maximize2, Minimize2, Navigation, Pause, Play, ZoomIn, ZoomOut } from 'lucide-react';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[character]));

function haversineKm([lat1, lon1], [lat2, lon2]) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function makePinIcon(color, label) {
  const safeLabel = escapeHtml(label);
  return L.divIcon({
    className: 'zc-map-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:${color};color:#fff;font-size:11px;font-weight:700;padding:4px 9px;border-radius:9999px;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.35);border:2px solid #fff;">${safeLabel}</div>
      <div style="width:10px;height:10px;background:${color};border:2px solid #fff;border-radius:9999px;margin-top:3px;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function makeRiderIcon(driverName, driverVehicle) {
  const tag = escapeHtml(driverName
    ? `${driverName}${driverVehicle ? ` • ${driverVehicle}` : ''}`
    : 'Delivery Rider');
  const bikeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>`;
  return L.divIcon({
    className: 'zc-rider-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
      <div style="position:relative;width:40px;height:40px;border-radius:9999px;background:#FF5A1F;border:3px solid #fff;box-shadow:0 0 0 8px rgba(255,90,31,0.28),0 6px 16px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;">${bikeSvg}</div>
      <div style="margin-top:5px;background:#141414;color:#fff;font-size:10px;font-weight:700;padding:3px 9px;border-radius:9999px;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.4);border:1px solid rgba(255,255,255,0.2);">${tag}</div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export default function LiveRouteMap({
  restaurantName,
  restaurantLat,
  restaurantLng,
  customerCity,
  customerLat,
  customerLng,
  progress = 15,
  driverName,
  driverGender,
  driverVehicle,
  lat,
  lng,
  trackingMode = 'simulated',
  autoTravel = false,
  onToggleAutoTravel,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const riderMarkerRef = useRef(null);
  const activeLineRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const origin = [Number(restaurantLat) || 12.975, Number(restaurantLng) || 77.605];
  const dest = [Number(customerLat) || 12.9716, Number(customerLng) || 77.5946];
  const riderPos = [Number(lat) || origin[0], Number(lng) || origin[1]];

  const totalKm = haversineKm(origin, dest);
  const remainingKm = haversineKm(riderPos, dest);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: riderPos,
      zoom: 14,
      zoomControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    L.marker(origin, { icon: makePinIcon('#FF5A1F', restaurantName || 'Kitchen') }).addTo(map);
    L.marker(dest, { icon: makePinIcon('#10B981', customerCity || 'Dropoff') }).addTo(map);

    // Planned full route (dashed)
    L.polyline([origin, dest], {
      color: '#64748B',
      weight: 4,
      dashArray: '8 8',
      opacity: 0.75,
    }).addTo(map);

    // Active completed route
    activeLineRef.current = L.polyline([origin, riderPos], {
      color: '#FF5A1F',
      weight: 5,
      opacity: 0.95,
    }).addTo(map);

    riderMarkerRef.current = L.marker(riderPos, { icon: makeRiderIcon(driverName, driverVehicle) }).addTo(map);

    const bounds = L.latLngBounds([origin, dest, riderPos]);
    map.fitBounds(bounds, { padding: [45, 45] });
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Live update rider marker & completed route when coordinates or driver change
  useEffect(() => {
    if (!mapRef.current || !riderMarkerRef.current || !activeLineRef.current) return;
    riderMarkerRef.current.setLatLng(riderPos);
    riderMarkerRef.current.setIcon(makeRiderIcon(driverName, driverVehicle));
    activeLineRef.current.setLatLngs([origin, riderPos]);
  }, [riderPos[0], riderPos[1], driverName, driverVehicle]);

  // Resize Leaflet cleanly when toggling fullscreen
  useEffect(() => {
    if (!mapRef.current) return;
    const timer = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 120);
    return () => clearTimeout(timer);
  }, [isFullscreen]);

  const handleRecenter = () => {
    if (!mapRef.current) return;
    const bounds = L.latLngBounds([origin, dest, riderPos]);
    mapRef.current.fitBounds(bounds, { padding: [45, 45] });
  };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#0F172A] text-white flex flex-col'
          : 'rounded-3xl bg-[#0F172A] text-white overflow-hidden border border-slate-800 shadow-xl'
      }
    >
      <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-bold flex items-center gap-2 text-slate-200">
            <Navigation className="w-4 h-4 text-[#FF5A1F]" />
            Live Delivery Route Map ({progress}%)
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-emerald-400 font-bold">
            {remainingKm.toFixed(2)} km left / {totalKm.toFixed(2)} km total
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          {onToggleAutoTravel && trackingMode === 'simulated' && (
            <button
              type="button"
              onClick={onToggleAutoTravel}
              className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 transition cursor-pointer ${
                autoTravel ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {autoTravel ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {autoTravel ? 'Auto-Traveling' : 'Paused'}
            </button>
          )}
          <span className="font-mono text-slate-400 hidden sm:inline">
            {trackingMode === 'gps' ? 'LIVE GPS' : 'SIMULATED'} • {riderPos[0].toFixed(5)}, {riderPos[1].toFixed(5)}
          </span>
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Map'}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-[#FF5A1F] text-white transition cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className={`relative w-full ${isFullscreen ? 'flex-1' : 'h-72 sm:h-96'}`}>
        <div ref={containerRef} className="w-full h-full z-0" />

        {/* Map Controls: Zoom In, Zoom Out, Recenter, Fullscreen */}
        <div className="absolute top-3 right-3 z-[400] flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
            className="w-9 h-9 rounded-xl bg-white text-[#141414] shadow-lg hover:bg-[#FF5A1F] hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
            className="w-9 h-9 rounded-xl bg-white text-[#141414] shadow-lg hover:bg-[#FF5A1F] hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRecenter}
            aria-label="Recenter route"
            className="w-9 h-9 rounded-xl bg-white text-[#141414] shadow-lg hover:bg-[#FF5A1F] hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            aria-label="Toggle fullscreen"
            className="w-9 h-9 rounded-xl bg-[#141414] text-white shadow-lg hover:bg-[#FF5A1F] flex items-center justify-center transition cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>

        <div className="absolute bottom-3 left-3 z-[400] flex items-center gap-2.5 bg-slate-900/90 backdrop-blur px-3.5 py-2 rounded-2xl border border-slate-700 text-xs shadow-lg">
          <div className="w-8 h-8 rounded-full bg-[#FF5A1F] border-2 border-white flex items-center justify-center shrink-0 shadow">
            <Bike className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="font-bold text-white leading-tight">
              {driverName ? driverName : 'Delivery Rider'}
              {driverGender && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-800 text-[10px] uppercase text-slate-300">{driverGender}</span>
              )}
            </p>
            <p className="text-[11px] text-slate-400 capitalize">
              {driverVehicle || 'Bike'} • {remainingKm.toFixed(2)} km away ({progress}%)
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
