// ===== URBANLENS AI — FRONTEND APP (React + Leaflet + axios) =====

// SECTION 0 — Imports
import { useState } from 'react';
import { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline } from 'react-leaflet';
import axios from 'axios';
// Import Leaflet's own stylesheet (required by the library for the map to render).
import 'leaflet/dist/leaflet.css';

// SECTION 0a — Inline styles (no external CSS files)
const styles = {
  app: { minHeight: '100vh', backgroundColor: '#f0f4f1', fontFamily: 'Arial, sans-serif' },
  header: { backgroundColor: '#1a3a2a', color: 'white', padding: '20px', textAlign: 'center' },
  headerTitle: { margin: 0, fontSize: '28px' },
  headerSubtitle: { margin: '4px 0 0 0', fontSize: '14px', opacity: 0.9 },
  layout: { display: 'flex', gap: '16px', padding: '16px' },
  formPanel: { width: '280px', flexShrink: 0, backgroundColor: '#ffffff', padding: '16px', borderRadius: '8px', boxShadow: '0 1px 4px rgba(0,0,0,0.15)', boxSizing: 'border-box' },
  label: { display: 'block', marginBottom: '4px', fontWeight: 'bold', fontSize: '13px', color: '#333' },
  input: { width: '100%', padding: '8px', marginBottom: '12px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid #ccc', fontSize: '14px' },
  button: { width: '100%', backgroundColor: '#2e7d32', color: 'white', padding: '10px', border: 'none', borderRadius: '4px', fontSize: '15px', cursor: 'pointer' },
  mapWrap: { flex: 1, height: '480px', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.15)' },
  loading: { textAlign: 'center', padding: '20px', fontStyle: 'italic', color: '#555' },
  error: { textAlign: 'center', padding: '20px', color: '#c62828', fontWeight: 'bold' },
  cards: { display: 'flex', gap: '16px', padding: '0 16px 16px 16px' },
  card: { flex: 1, border: '1px solid #9e9e9e', borderRadius: '8px', padding: '16px', backgroundColor: '#ffffff' },
  cardHealthiest: { flex: 1, border: '2px solid #2e7d32', borderRadius: '8px', padding: '16px', backgroundColor: '#ffffff' },
  cardTitle: { margin: '0 0 10px 0', fontSize: '18px' },
  stat: { margin: '6px 0', fontSize: '14px' },
  score: { margin: '10px 0 0 0', fontWeight: 'bold', fontSize: '16px' },
  whyPanel: { backgroundColor: '#1a3a2a', color: 'white', margin: '0 16px 16px 16px', padding: '16px', borderRadius: '8px', fontSize: '15px', lineHeight: 1.6 },
};

// SECTION 1 — Header
// Renders the app title bar with dark green background and white text.
function Header() {
  return (
    <header style={styles.header}>
      <h1 style={styles.headerTitle}>UrbanLens AI</h1>
      <p style={styles.headerSubtitle}>Personalized Healthy Route Planner for Chennai</p>
    </header>
  );
}

// SECTION 2 — Health score formula
// Converts an edge's environmental stats into a single 0-100 health score.
function healthScore(stats) {
  // Compute the weighted score; greenery subtracts because it is beneficial.
  const raw = 100 - ((stats.aqi / 200) * 40 + (stats.heat / 50) * 20 + (stats.noise / 100) * 20 - (stats.greenery / 100) * 20);
  // Clamp the result between 0 and 100 and round to a whole number.
  return Math.max(0, Math.min(100, Math.round(raw)));
}

// SECTION 3 — Route Card
// Renders one card per route type with its stats and overall health score.
function RouteCard({ title, data, isHealthiest }) {
  // Render nothing if this route has no data.
  if (!data) return null;
  // Pick the green border style for the healthiest card, grey otherwise.
  const cardStyle = isHealthiest ? styles.cardHealthiest : styles.card;
  // Calculate the overall health score from the route's averaged stats.
  const score = healthScore(data.stats);
  return (
    <div style={cardStyle}>
      <h3 style={styles.cardTitle}>{title}</h3>
      <p style={styles.stat}>🌫️ AQI: {Math.round(data.stats.aqi)}</p>
      <p style={styles.stat}>🌡️ Heat: {Math.round(data.stats.heat)}°C</p>
      <p style={styles.stat}>🔊 Noise: {Math.round(data.stats.noise)} dB</p>
      <p style={styles.stat}>🌳 Greenery: {Math.round(data.stats.greenery)}/100</p>
      <p style={styles.score}>Overall Health Score: {score}/100</p>
    </div>
  );
}

// SECTION 4 — Why This Route panel
// Compares the healthiest route against the fastest route and explains the choice.
function WhyThisRoute({ routes }) {
  // Hide the panel until both the fastest and healthiest routes exist.
  if (!routes || !routes.fastest || !routes.healthiest) return null;
  // Short alias for the fastest route's averaged stats.
  const fs = routes.fastest.stats;
  // Short alias for the healthiest route's averaged stats.
  const hs = routes.healthiest.stats;
  // Percentage by which AQI drops versus the fastest route (guard divide-by-zero).
  const pctLowerAQI = fs.aqi > 0 ? Math.round(((fs.aqi - hs.aqi) / fs.aqi) * 100) : 0;
  // Percentage by which greenery increases versus the fastest route.
  const pctMoreGreenery = fs.greenery > 0 ? Math.round(((hs.greenery - fs.greenery) / fs.greenery) * 100) : 0;
  // Percentage by which noise drops versus the fastest route.
  const pctLessNoise = fs.noise > 0 ? Math.round(((fs.noise - hs.noise) / fs.noise) * 100) : 0;
  return (
    <div style={styles.whyPanel}>
      <strong>Why This Route?</strong>{' '}
      The Healthiest Route was recommended because it has {pctLowerAQI}% lower AQI, {pctMoreGreenery}% more greenery, and {pctLessNoise}% less noise compared to the Fastest Route.
    </div>
  );
}

// SECTION 5 — Root App component
function App() {
  // State for the source coordinates text input (default Chennai city centre).
  const [srcInput, setSrcInput] = useState('13.0827, 80.2707');
  // State for the destination coordinates text input.
  const [dstInput, setDstInput] = useState('13.0500, 80.2100');
  // State for the selected health profile.
  const [profile, setProfile] = useState('Normal');
  // State that shows the loading message while the API request is pending.
  const [loading, setLoading] = useState(false);
  // State that holds the three returned routes once they arrive.
  const [routes, setRoutes] = useState(null);
  // State that holds any error message to display.
  const [error, setError] = useState(null);

  // SECTION 5a — Submit handler
  // Parses both coordinate inputs, calls the backend API, and updates state.
  const handleSubmit = async (event) => {
    // Prevent the form from reloading the page on submit.
    event.preventDefault();
    // Split the source string on commas and convert each part to a number.
    const srcParts = srcInput.split(',').map((part) => parseFloat(part.trim()));
    // Split the destination string on commas and convert each part to a number.
    const dstParts = dstInput.split(',').map((part) => parseFloat(part.trim()));
    // Validate that both inputs have exactly two valid numeric parts.
    if (srcParts.length !== 2 || dstParts.length !== 2 || srcParts.some(isNaN) || dstParts.some(isNaN)) {
      // Show a clear message when the coordinates are malformed.
      setError('Please enter valid coordinates as lat, lng.');
      // Clear any previously loaded routes so stale data is not shown.
      setRoutes(null);
      // Stop here without calling the API.
      return;
    }
    // Show the loading message while the request is in flight.
    setLoading(true);
    // Clear any previous error message before the new request.
    setError(null);
    try {
      // POST the parsed coordinates and profile to the backend endpoint.
      const res = await axios.post('http://localhost:8000/route', {
        src_lat: srcParts[0],
        src_lng: srcParts[1],
        dst_lat: dstParts[0],
        dst_lng: dstParts[1],
        profile: profile,
      });
      // Store the returned fastest/balanced/healthiest routes.
      setRoutes(res.data);
    } catch (err) {
      // Clear any stale routes when the request fails.
      setRoutes(null);
      // Show the friendly not-found message on any error.
      setError('Route not found. Try different locations.');
    } finally {
      // Always hide the loading message once the request completes.
      setLoading(false);
    }
  };

  // SECTION 5b — Route metadata for map polylines and cards.
  const routeTypes = [
    // Fastest route renders red with weight 4.
    { key: 'fastest', label: 'Fastest', color: '#d32f2f', weight: 4 },
    // Balanced route renders orange with weight 4.
    { key: 'balanced', label: 'Balanced', color: '#f57c00', weight: 4 },
    // Healthiest route renders green with weight 5.
    { key: 'healthiest', label: 'Healthiest', color: '#2e7d32', weight: 5 },
  ];

  return (
    <div style={styles.app}>
      {/* Render the header section. */}
      <Header />
      <div style={styles.layout}>
        {/* SECTION 2 — Input form (left panel) */}
        <form style={styles.formPanel} onSubmit={handleSubmit}>
          <label style={styles.label} htmlFor="src">Source (lat, lng)</label>
          <input id="src" style={styles.input} value={srcInput} onChange={(e) => setSrcInput(e.target.value)} />
          <label style={styles.label} htmlFor="dst">Destination (lat, lng)</label>
          <input id="dst" style={styles.input} value={dstInput} onChange={(e) => setDstInput(e.target.value)} />
          <label style={styles.label} htmlFor="profile">Health Profile</label>
          <select id="profile" style={styles.input} value={profile} onChange={(e) => setProfile(e.target.value)}>
            <option value="Normal">Normal</option>
            <option value="Asthma">Asthma</option>
            <option value="Senior Citizen">Senior Citizen</option>
            <option value="Runner">Runner</option>
            <option value="Cyclist">Cyclist</option>
          </select>
          <button type="submit" style={styles.button}>Find Healthy Route</button>
        </form>

        {/* SECTION 3 — Map (centre, full width) */}
        <div style={styles.mapWrap}>
          <MapContainer center={[13.08, 80.27]} zoom={12} style={{ height: '100%', width: '100%' }}>
            {/* OpenStreetMap tile layer. */}
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap contributors' />
            {/* Draw one coloured polyline per returned route. */}
            {routes &&
              routeTypes.map((rt) =>
                routes[rt.key] && routes[rt.key].coords ? (
                  // Render the route polyline with its assigned colour and weight.
                  <Polyline key={rt.key} positions={routes[rt.key].coords} pathOptions={{ color: rt.color, weight: rt.weight }} />
                ) : null
              )}
          </MapContainer>
        </div>
      </div>

      {/* Show the loading message while the API request is pending. */}
      {loading && <div style={styles.loading}>Calculating your healthy route...</div>}
      {/* Show the error message when the request fails. */}
      {error && <div style={styles.error}>{error}</div>}

      {/* SECTION 4 — Route Cards (3 side by side below the map) */}
      {routes && (
        <div style={styles.cards}>
          {/* Render one card for each route type. */}
          {routeTypes.map((rt) => (
            <RouteCard key={rt.key} title={rt.label} data={routes[rt.key]} isHealthiest={rt.key === 'healthiest'} />
          ))}
        </div>
      )}

      {/* SECTION 5 — Why This Route panel (green box below the cards) */}
      {routes && <WhyThisRoute routes={routes} />}
    </div>
  );
}

// Export the App component as the default export.
export default App;
