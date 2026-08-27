import { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import 'leaflet/dist/leaflet.css';

/* ============ GLOBAL STYLES (embedded, no external CSS files) ============ */
const globalStyles = `
html, body { margin: 0; padding: 0; }
body { font-family: 'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif; background: #f2faf5; color: #0f172a; }

/* Main two-column layout */
.ul-grid { display: grid; grid-template-columns: 304px minmax(0, 1fr); gap: 20px; align-items: start; }

/* Results cards layout */
.ul-results { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }

/* Map sizing and rounding */
.ul-map-wrap { position: relative; height: clamp(440px, 70vh, 680px); border-radius: 18px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 16px 40px rgba(3, 60, 25, 0.10); }
.ul-map { height: 100%; width: 100%; z-index: 0; }

/* Primary button interaction states */
.ul-btn:active { transform: translateY(1px); }
.ul-btn:hover:not(:disabled) { background-color: #15803d !important; box-shadow: 0 8px 20px rgba(22, 163, 74, 0.35); }
.ul-btn:disabled { opacity: 0.75; cursor: wait; }

/* Autocomplete suggestion list */
.ul-sugg { position: absolute; left: 0; right: 0; top: calc(100% + 6px); background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; box-shadow: 0 12px 30px rgba(2, 45, 22, 0.14); z-index: 1200; overflow: hidden; padding: 4px; }
.ul-sugg-item { display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 10px; border: 0; background: transparent; color: #0f172a; font-size: 13px; text-align: left; cursor: pointer; border-radius: 8px; }
.ul-sugg-item:hover { background: #ecfdf3; }
.ul-sugg-item span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Compact metric rows inside a result card */
.ul-metric { display: flex; align-items: center; gap: 10px; padding: 4px 0; }
.ul-metric-icon { width: 32px; height: 32px; border-radius: 9px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }

/* Loading spinner */
.ul-spinner { width: 18px; height: 18px; border: 2px solid rgba(255,255,255,0.4); border-top-color: #ffffff; border-radius: 50%; animation: ul-spin 0.7s linear infinite; }
@keyframes ul-spin { to { transform: rotate(360deg); } }

/* Map status pills */
.ul-pill { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); z-index: 1000; display: flex; align-items: center; gap: 10px; padding: 10px 18px; border-radius: 999px; font-size: 13.5px; font-weight: 600; box-shadow: 0 8px 24px rgba(2, 45, 22, 0.18); }

/* Floating map legend chips */
.ul-legend { position: absolute; bottom: 14px; left: 14px; z-index: 1000; display: flex; gap: 8px; background: rgba(255,255,255,0.92); padding: 8px 12px; border-radius: 12px; box-shadow: 0 6px 18px rgba(2, 45, 22, 0.14); }

/* Route cards become clickable in the highlight feature */
.ul-result-card { cursor: pointer; transition: box-shadow 0.15s ease, transform 0.15s ease; }
.ul-result-card:hover { transform: translateY(-2px); }

/* Responsive */
@media (max-width: 1020px) { .ul-grid { grid-template-columns: 1fr; } .ul-results { grid-template-columns: 1fr; } .ul-map-wrap { height: 58vh; } .ul-hide-mobile { display: none; } }
`;

/* ============ INLINE SVG ICONS ============ */
const Icon = ({ children, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const SearchIcon = () => (<Icon><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" /></Icon>);
const MapPinIcon = () => (<Icon><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></Icon>);
const SwapIcon = () => (<Icon><path d="M17 2l4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" /></Icon>);
const WindIcon = () => (<Icon><path d="M3 8h9a2 2 0 1 0-2-2" /><path d="M3 12h12a2 2 0 1 1-2 2" /><path d="M3 16h6a2 2 0 1 1-2 2" /></Icon>);
const ThermometerIcon = () => (<Icon><path d="M14 14.76V4a2 2 0 0 0-4 0v10.76a4 4 0 1 0 4 0z" /></Icon>);
const VolumeIcon = () => (<Icon><path d="M11 5 6 9H2v6h4l5 4z" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /></Icon>);
const LeafIcon = () => (<Icon><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" /><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" /></Icon>);
const ClockIcon = () => (<Icon><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></Icon>);
const RouteIcon = () => (<Icon><circle cx="6" cy="19" r="3" /><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" /><circle cx="18" cy="5" r="3" /></Icon>);
const HeartIcon = () => (<Icon><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></Icon>);

/* ============ APP CONSTANTS ============ */
const PROFILE_INFO = [
  { name: 'Normal', desc: 'Balanced everyday commute' },
  { name: 'Asthma', desc: 'Clean air first' },
  { name: 'Senior Citizen', desc: 'Heat & air quality first' },
  { name: 'Runner', desc: 'Low heat, clean air' },
  { name: 'Cyclist', desc: 'Air, quiet & green' },
];
// Route metadata now uses the highlight-feature colours and default weights.
const ROUTE_META = [
  { key: 'fastest', label: 'Fastest', color: '#e74c3c', weight: 4 },
  { key: 'balanced', label: 'Balanced', color: '#f39c12', weight: 4 },
  { key: 'healthiest', label: 'Healthiest', color: '#27ae60', weight: 5 },
];
const CHENNAI_VIEWBOX = '80.00,12.85,80.42,13.35';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

/* ============ FEATURE 1: CUSTOM MARKER ICONS (green A / red B) ============ */
// Green circle icon with the letter "A" for the source marker.
const startIcon = L.divIcon({
  className: "",
  html: `<div style="
    background:#27ae60;
    color:white;
    width:32px;
    height:32px;
    border-radius:50%;
    display:flex;
    align-items:center;
    justify-content:center;
    font-weight:bold;
    font-size:16px;
    border: 3px solid white;
    box-shadow: 0 2px 6px rgba(0,0,0,0.4);
  ">A</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
});
// Red circle icon with the letter "B" for the destination marker.
const endIcon = L.divIcon({
  className: "",
  html: `<div style="
    background:#e74c3c;
    color:white;
    width:32px;
    height:32px;
    border-radius:50%;
    display:flex;
    align-items:center;
    justify-content:center;
    font-weight:bold;
    font-size:16px;
    border: 3px solid white;
    box-shadow: 0 2px 6px rgba(0,0,0,0.4);
  ">B</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
});

/* ============ HELPERS ============ */
const geocode = async (query) => {
  if (!query || !query.trim()) return null;
  try {
    const res = await axios.get(NOMINATIM_URL, {
      params: { q: query.trim(), format: 'json', limit: 1, countrycodes: 'in', viewbox: CHENNAI_VIEWBOX, bounded: 1 },
      timeout: 10000,
    });
    if (res.data && res.data.length) {
      const p = res.data[0];
      return { label: p.display_name, lat: parseFloat(p.lat), lng: parseFloat(p.lon) };
    }
    return null;
  } catch { return null; }
};

const healthScore = (stats) => {
  const raw = 100 - ((stats.aqi / 200) * 40 + (stats.heat / 50) * 20 + (stats.noise / 100) * 20 - (stats.greenery / 100) * 20);
  return Math.max(0, Math.min(100, Math.round(raw)));
};

const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m || 0)} m`);
const fmtTime = (s) => {
  if (!s || s <= 0) return '—';
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const mm = min % 60;
  return mm ? `${h}h ${mm}m` : `${h}h`;
};

/* ============ COMPONENT: Header ============ */
function Header() {
  return (
    <header style={{ background: 'linear-gradient(120deg, #14532d 0%, #1a6b37 55%, #22a55a 100%)', color: '#fff', padding: '18px 24px' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg, #4ade80, #16a34a)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', boxShadow: '0 6px 16px rgba(22,163,74,0.4)' }}>
          <LeafIcon size={24} />
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 700, letterSpacing: '-0.2px' }}>UrbanLens AI</h1>
          <p style={{ margin: '2px 0 0 0', fontSize: '12.5px', opacity: 0.85 }}>Personalized Healthy Route Planner for Chennai</p>
        </div>
        <div className="ul-hide-mobile" style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <span style={{ fontSize: '12px', fontWeight: 600, background: 'rgba(255,255,255,0.14)', padding: '6px 12px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.2)' }}>Powered by OpenStreetMap</span>
        </div>
      </div>
    </header>
  );
}

/* ============ COMPONENT: SearchInput with autocomplete ============ */
function SearchInput({ label, icon, placeholder, text, onTextChange, onPick }) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const fetchSuggestions = (q) => {
    axios.get(NOMINATIM_URL, {
      params: { q, format: 'json', limit: 6, countrycodes: 'in', viewbox: CHENNAI_VIEWBOX, bounded: 1 },
      timeout: 8000,
    }).then((res) => {
      if (res.data && res.data.length) { setSuggestions(res.data); setOpen(true); }
      else { setSuggestions([]); setOpen(false); }
    }).catch(() => { setSuggestions([]); setOpen(false); });
  };

  const handleChange = (e) => {
    const v = e.target.value;
    onTextChange(v);
    onPick(null);
    clearTimeout(timer.current);
    if (v.trim().length < 3) { setSuggestions([]); setOpen(false); return; }
    timer.current = setTimeout(() => fetchSuggestions(v.trim()), 350);
  };

  const pick = (s) => {
    onTextChange(s.display_name.split(',')[0]);
    onPick({ label: s.display_name, lat: parseFloat(s.lat), lng: parseFloat(s.lon) });
    setOpen(false);
    setSuggestions([]);
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', marginBottom: 12 }}>
      <label style={{ display: 'block', margin: '0 0 6px 4px', fontSize: '13px', fontWeight: 700, color: '#475569' }}>{label}</label>
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#16a34a', display: 'flex' }}>{icon}</span>
        <input
          value={text}
          onChange={handleChange}
          placeholder={placeholder}
          onFocus={() => { if (suggestions.length) setOpen(true); }}
          style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px 11px 38px', border: '1px solid #d9e4dd', borderRadius: 12, fontSize: '14px', background: '#f8fcfa', outline: 'none', transition: 'border 0.15s, box-shadow 0.15s' }}
          onFocusCapture={(e) => { e.currentTarget.style.borderColor = '#34d399'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(52,211,153,0.25)'; }}
          onBlurCapture={(e) => { e.currentTarget.style.borderColor = '#d9e4dd'; e.currentTarget.style.boxShadow = 'none'; }}
        />
      </div>
      {open && suggestions.length > 0 && (
        <div className="ul-sugg">
          {suggestions.map((s, i) => (
            <button key={i} type="button" className="ul-sugg-item" onMouseDown={() => pick(s)}>
              <span style={{ color: '#16a34a', flexShrink: 0 }}><MapPinIcon size={15} /></span>
              <span>{s.display_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============ COMPONENT: WherePanel (From / Swap / To / Profile) ============ */
function WherePanel({ fromText, toText, fromLoc, toLoc, profile, setFromText, setToText, setFromLoc, setToLoc, setProfile, onSwap, onSubmit, loading }) {
  return (
    <form className="ul-panel" onSubmit={onSubmit} style={{ background: '#fff', borderRadius: 18, padding: 18, boxShadow: '0 16px 40px rgba(3, 60, 25, 0.10)', border: '1px solid #e2e8f0' }}>
      <h3 style={{ margin: '0 0 4px 4px', fontSize: '16px', fontWeight: 700 }}>Plan your route</h3>
      <p style={{ margin: '0 0 14px 4px', fontSize: '12.5px', color: '#64748b' }}>Enter places — we'll handle the coordinates.</p>

      {/* From / Starting Location */}
      <SearchInput label="From / Starting Location" icon={<MapPinIcon size={16} />} placeholder="Enter starting location" text={fromText} onTextChange={setFromText} onPick={setFromLoc} />

      {/* Swap button between From and To */}
      <div style={{ display: 'flex', justifyContent: 'center', margin: '-4px 0 4px' }}>
        <button type="button" onClick={onSwap} title="Swap direction" style={{ width: 38, height: 38, borderRadius: '50%', border: '1px solid #d9e4dd', background: '#f0fcf5', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 4px 10px rgba(2,45,22,0.08)' }}>
          <SwapIcon size={17} />
        </button>
      </div>

      {/* To / Destination */}
      <SearchInput label="To / Destination" icon={<MapPinIcon size={16} />} placeholder="Enter destination" text={toText} onTextChange={setToText} onPick={setToLoc} />

      {/* Health Profile */}
      <label style={{ display: 'block', margin: '10px 0 6px 4px', fontSize: '13px', fontWeight: 700, color: '#475569' }}>Health Profile</label>
      <div style={{ width: '100%', boxSizing: 'border-box', padding: '0 12px 0 38px', border: '1px solid #d9e4dd', borderRadius: 12, background: '#f8fcfa', position: 'relative' }}>
        <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#16a34a', display: 'flex' }}><HeartIcon size={16} /></span>
        <select
          value={profile}
          onChange={(e) => setProfile(e.target.value)}
          style={{ width: '100%', boxSizing: 'border-box', padding: '11px 0', border: 0, background: 'transparent', fontSize: '14px', color: '#0f172a', outline: 'none', appearance: 'none', cursor: 'pointer', backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0 center' }}
        >
          {PROFILE_INFO.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
        </select>
      </div>
      <p style={{ margin: '6px 0 14px 4px', fontSize: '12px', color: '#64748b' }}>{PROFILE_INFO.find((p) => p.name === profile)?.desc}</p>

      {/* Find Healthy Route button */}
      <button type="submit" className="ul-btn" disabled={loading} style={{ width: '100%', padding: '13px 16px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg, #16a34a, #15803d)', color: '#fff', fontSize: '15px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, boxShadow: '0 8px 20px rgba(22,163,74,0.28)' }}>
        {loading ? (<><span className="ul-spinner" />Planning routes…</>) : (<><RouteIcon size={18} />Find Healthy Route</>)}
      </button>
    </form>
  );
}

/* ============ FEATURE 2: MAP EVENTS (click empty map to deselect) ============ */
// Renders nothing; only listens for clicks on the map background.
function MapEvents({ onMapClick }) {
  // Register the map click handler through react-leaflet's hook.
  useMapEvents({
    // When the bare map (not a route) is clicked, run the deselect callback.
    click: onMapClick,
  });
  // This component does not draw anything on the map.
  return null;
}

/* ============ COMPONENT: Map ============ */
function MapSection({ routes, loading, error, markers, selectedRoute, onSelectRoute }) {
  return (
    <section className="ul-map-wrap">
      <MapContainer center={[13.0827, 80.2707]} zoom={12} className="ul-map">
        {/* CartoDB light tiles (OpenStreetMap data) for a clean SaaS look */}
        <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>' />

        {/* FEATURE 2: clicking empty map area deselects the highlighted route */}
        <MapEvents onMapClick={() => onSelectRoute(null)} />

        {/* FEATURE 1: green "A" marker at the source with a Start popup */}
        {markers && markers.src && (
          <Marker position={[markers.src.lat, markers.src.lng]} icon={startIcon}>
            {/* Popup shows the resolved place name of the source */}
            <Popup>Start: {markers.src.label}</Popup>
          </Marker>
        )}

        {/* FEATURE 1: red "B" marker at the destination with an End popup */}
        {markers && markers.dst && (
          <Marker position={[markers.dst.lat, markers.dst.lng]} icon={endIcon}>
            {/* Popup shows the resolved place name of the destination */}
            <Popup>End: {markers.dst.label}</Popup>
          </Marker>
        )}

        {/* Three route polylines with click-to-highlight behaviour */}
        {routes && ROUTE_META.map((rt) =>
          routes[rt.key] && routes[rt.key].coords ? (
            <Polyline
              key={rt.key}
              positions={routes[rt.key].coords}
              // Style depends on whether this route is selected or dimmed
              pathOptions={{
                // Keep the route colour from the metadata table
                color: rt.color,
                // Selected route becomes weight 8, others keep their default
                weight: selectedRoute === rt.key ? 8 : rt.weight,
                // Selected is fully opaque, dimmed routes fade to 0.3, default 0.7
                opacity: selectedRoute === rt.key ? 1.0 : (selectedRoute ? 0.3 : 0.7),
              }}
              // Make the polyline clickable for the highlight interaction
              eventHandlers={{
                // Clicking this polyline selects it (Leaflet stops map propagation)
                click: () => onSelectRoute(rt.key),
              }}
            />
          ) : null
        )}
      </MapContainer>

      {/* Loading / error pill on top of the map */}
      {loading && <div className="ul-pill" style={{ background: '#14532d', color: '#fff' }}><span className="ul-spinner" />Planning your healthy route…</div>}
      {error && <div className="ul-pill" style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}>{error}</div>}

      {/* Map legend chips */}
      {routes && (
        <div className="ul-legend">
          {ROUTE_META.map((rt) => (
            <span key={rt.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '12px', fontWeight: 600, color: '#334155' }}>
              <span style={{ width: 14, height: 4, borderRadius: 999, background: rt.color }} />{rt.label}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

/* ============ COMPONENT: Result metric row ============ */
function Metric({ icon, label, value, tint }) {
  return (
    <div className="ul-metric">
      <span className="ul-metric-icon" style={{ background: tint.bg, color: tint.fg }}>{icon}</span>
      <div style={{ lineHeight: 1.15 }}>
        <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.4px' }}>{label}</div>
        <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{value}</div>
      </div>
    </div>
  );
}

/* ============ COMPONENT: Result card (now clickable + highlightable) ============ */
function ResultCard({ meta, data, profile, selected, onSelect }) {
  // Render nothing if this route has no data.
  if (!data) return null;
  const s = data.stats;
  const score = healthScore(s);
  const isBest = meta.key === 'healthiest';
  return (
    // FEATURE 2: clicking the card highlights the matching route on the map
    <div
      className="ul-result-card"
      onClick={() => onSelect(meta.key)}
      style={{
        background: '#fff',
        borderRadius: 18,
        border: `1.5px solid ${isBest ? '#16a34a' : '#e2e8f0'}`,
        // FEATURE 2: selected card gets a coloured glow ring instead of its shadow
        boxShadow: selected ? `0 0 0 3px ${meta.color}` : (isBest ? '0 14px 34px rgba(22,163,74,0.20)' : '0 10px 26px rgba(3,60,25,0.07)'),
        padding: 18,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {isBest && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, background: 'linear-gradient(90deg,#16a34a,#4ade80)' }} />}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <span style={{ width: 10, height: 10, borderRadius: '50%', background: meta.color }} />
        <span style={{ fontSize: '15px', fontWeight: 800 }}>{meta.label} Route</span>
        {isBest && <span style={{ marginLeft: 'auto', fontSize: '11px', fontWeight: 700, color: '#15803d', background: '#ecfdf3', padding: '4px 9px', borderRadius: 999 }}>Best for {profile}</span>}
      </div>

      {/* Overall health score */}
      <div style={{ margin: '0 0 14px', padding: '14px', borderRadius: 14, background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)', textAlign: 'center' }}>
        <div style={{ fontSize: '34px', fontWeight: 800, color: '#14532d', lineHeight: 1 }}>{score}</div>
        <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#15803d', letterSpacing: '0.4px', marginTop: 4 }}>HEALTH SCORE / 100</div>
      </div>

      <Metric icon={<WindIcon size={16} />} label="AQI · PM2.5" value={Math.round(s.aqi)} tint={{ bg: '#eef2ff', fg: '#4f46e5' }} />
      <Metric icon={<ThermometerIcon size={16} />} label="Temperature" value={`${Math.round(s.heat)}°C`} tint={{ bg: '#fff7ed', fg: '#ea580c' }} />
      <Metric icon={<VolumeIcon size={16} />} label="Noise" value={`${Math.round(s.noise)} dB`} tint={{ bg: '#fef2f2', fg: '#dc2626' }} />
      <Metric icon={<LeafIcon size={16} />} label="Green View Index" value={`${Math.round(s.greenery)}/100`} tint={{ bg: '#ecfdf3', fg: '#16a34a' }} />
      <div style={{ borderTop: '1px dashed #e2e8f0', margin: '10px 0' }} />
      <Metric icon={<RouteIcon size={16} />} label="Distance" value={fmtDist(data.distance_m)} tint={{ bg: '#f1f5f9', fg: '#475569' }} />
      <Metric icon={<ClockIcon size={16} />} label="Travel Time" value={fmtTime(data.time_s)} tint={{ bg: '#f1f5f9', fg: '#475569' }} />
    </div>
  );
}

/* ============ COMPONENT: Why this route ============ */
function WhyPanel({ routes, profile }) {
  if (!routes || !routes.fastest || !routes.healthiest || !routes.balanced) return null;
  const fs = routes.fastest.stats;
  const hs = routes.healthiest.stats;
  const bs = routes.balanced.stats;
  const pctLowerAQI = fs.aqi > 0 ? Math.round(((fs.aqi - hs.aqi) / fs.aqi) * 100) : 0;
  const pctMoreGreen = fs.greenery > 0 ? Math.round(((hs.greenery - fs.greenery) / fs.greenery) * 100) : 0;
  const pctLessNoise = fs.noise > 0 ? Math.round(((fs.noise - hs.noise) / fs.noise) * 100) : 0;
  return (
    <div style={{ marginTop: 20, borderRadius: 18, padding: '18px 22px', background: 'linear-gradient(120deg, #14532d, #15803d)', color: '#fff', display: 'flex', alignItems: 'center', gap: 16, boxShadow: '0 14px 34px rgba(20,83,45,0.30)' }}>
      <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><HeartIcon size={22} /></div>
      <div>
        <div style={{ fontSize: '14px', fontWeight: 800, marginBottom: 3 }}>Why This Route?</div>
        <div style={{ fontSize: '13.5px', lineHeight: 1.55, opacity: 0.92 }}>
          The <strong>Healthiest Route</strong> beats the <strong>Fastest Route</strong> with <strong>{Math.max(pctLowerAQI, 0)}% lower AQI</strong>, <strong>{Math.max(pctMoreGreen, 0)}% more greenery</strong>, and <strong>{Math.max(pctLessNoise, 0)}% less noise</strong> — ideal for your <strong>{profile}</strong> profile.
        </div>
      </div>
    </div>
  );
}

/* ============ MAIN APP ============ */
function App() {
  const [fromText, setFromText] = useState('Anna Nagar, Chennai');
  const [toText, setToText] = useState('Marina Beach, Chennai');
  const [fromLoc, setFromLoc] = useState(null);
  const [toLoc, setToLoc] = useState(null);
  const [profile, setProfile] = useState('Normal');
  const [loading, setLoading] = useState(false);
  const [routes, setRoutes] = useState(null);
  const [error, setError] = useState(null);
  // FEATURE 2: which route is highlighted — null, "fastest", "balanced", "healthiest"
  const [selectedRoute, setSelectedRoute] = useState(null);
  // FEATURE 1: source/destination markers — only set after a successful search
  const [markers, setMarkers] = useState(null);
  const resultsRef = useRef(null);

  // Pre-resolve the default places into coordinates on first load.
  useEffect(() => {
    geocode('Anna Nagar, Chennai').then((loc) => loc && setFromLoc(loc));
    geocode('Marina Beach, Chennai').then((loc) => loc && setToLoc(loc));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll results into view once a route arrives.
  useEffect(() => {
    if (routes && resultsRef.current) resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [routes]);

  const swap = () => {
    setFromText(toText); setFromLoc(toLoc);
    setToText(fromText); setToLoc(fromLoc);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    // FEATURE 2: a new search always clears any route highlight
    setSelectedRoute(null);
    // Geocode any field that still holds raw text instead of a picked place.
    const f = fromLoc || (await geocode(fromText));
    const t = toLoc || (await geocode(toText));
    if (!f) { setError('Could not find that starting location. Pick from the suggestions.'); return; }
    if (!t) { setError('Could not find that destination. Pick from the suggestions.'); setFromLoc(f); return; }
    setFromLoc(f); setToLoc(t);
    setLoading(true);
    try {
      const res = await axios.post('http://localhost:8000/route', {
        src_lat: f.lat, src_lng: f.lng, dst_lat: t.lat, dst_lng: t.lng, profile,
      });
      setRoutes(res.data);
      // FEATURE 1: replace old A/B markers with the newly searched places
      setMarkers({ src: f, dst: t });
    } catch {
      setRoutes(null);
      // FEATURE 1: remove stale markers when no route could be found
      setMarkers(null);
      setError('Route not found. Try different locations.');
    } finally { setLoading(false); }
  };

  return (
    <div>
      <style>{globalStyles}</style>
      <Header />

      <main style={{ maxWidth: 1280, margin: '0 auto', padding: '22px 20px 40px' }}>
        <div className="ul-grid">
          {/* Left panel: route inputs */}
          <WherePanel
            fromText={fromText} toText={toText}
            fromLoc={fromLoc} toLoc={toLoc}
            profile={profile}
            setFromText={setFromText} setToText={setToText}
            setFromLoc={setFromLoc} setToLoc={setToLoc}
            setProfile={setProfile}
            onSwap={swap}
            onSubmit={handleSubmit}
            loading={loading}
          />

          {/* Map (now receives markers + highlight state) */}
          <MapSection
            routes={routes}
            loading={loading}
            error={error}
            markers={markers}
            selectedRoute={selectedRoute}
            onSelectRoute={setSelectedRoute}
          />
        </div>

        {/* Results */}
        {routes && (
          <section ref={resultsRef} style={{ marginTop: 24, scrollMarginTop: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 800 }}>Your Routes</h2>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#15803d', background: '#ecfdf3', border: '1px solid #bbf7d0', padding: '4px 10px', borderRadius: 999 }}>{profile} profile · Chennai</span>
            </div>
            <div className="ul-results">
              {/* FEATURE 2: cards are clickable and glow when their route is selected */}
              {ROUTE_META.map((rt) => (
                <ResultCard
                  key={rt.key}
                  meta={rt}
                  data={routes[rt.key]}
                  profile={profile}
                  selected={selectedRoute === rt.key}
                  onSelect={setSelectedRoute}
                />
              ))}
            </div>
          </section>
        )}

        {/* Why this route */}
        {routes && <WhyPanel routes={routes} profile={profile} />}
      </main>

      <footer style={{ textAlign: 'center', padding: '18px', fontSize: '12px', color: '#94a3b8' }}>
        UrbanLens AI · Route data © OpenStreetMap contributors · Air quality & weather from OpenAQ & Open-Meteo
      </footer>
    </div>
  );
}

export default App;
