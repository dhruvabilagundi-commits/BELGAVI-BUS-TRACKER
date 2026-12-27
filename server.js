const express = require('express');
const app = express();
app.use(express.json());
app.use(express.static('public'));

// bus number -> { riderId -> { lat, lng, time } }
const buses = {};
const STALE_MS = 30000; // ignore phones silent for 30 seconds

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// A phone sends its location
app.post('/api/location', (req, res) => {
  const { bus, riderId, lat, lng } = req.body;
  if (!bus || !riderId || typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'bad data' });
  }
  if (!buses[bus]) buses[bus] = {};
  buses[bus][riderId] = { lat, lng, time: Date.now() };
  res.json({ ok: true });
});

// A rider stops sharing
app.post('/api/stop', (req, res) => {
  const { bus, riderId } = req.body;
  if (buses[bus]) delete buses[bus][riderId];
  res.json({ ok: true });
});

// The map asks: where is every bus?
app.get('/api/buses', (req, res) => {
  const now = Date.now();
  const result = [];
  for (const bus in buses) {
    const live = Object.values(buses[bus]).filter(p => now - p.time < STALE_MS);
    if (live.length === 0) continue;
    result.push({
      bus,
      lat: median(live.map(p => p.lat)),
      lng: median(live.map(p => p.lng)),
      sharing: live.length
    });
  }
  res.json(result);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Running on port ' + PORT));
