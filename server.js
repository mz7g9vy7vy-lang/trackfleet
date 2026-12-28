require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db/database');
const authRoutes = require('./routes/auth');
const vehicleRoutes = require('./routes/vehicles');
const trackingRoutes = require('./routes/tracking');
const authMiddleware = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', authRoutes);
app.use('/api/vehicles', authMiddleware, vehicleRoutes);
app.use('/api/tracking', authMiddleware, trackingRoutes);

app.get('/api/health', (req, res) => {
  const traccarUrl = process.env.TRACCAR_URL;
  res.json({
    status: 'ok',
    mode: traccarUrl ? 'traccar' : 'demo',
    traccar: traccarUrl || 'nao configurado'
  });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`TrackFleet rodando na porta ${PORT}`);
  console.log(`Modo: ${process.env.TRACCAR_URL ? 'Traccar' : 'Demo (simulado)'}`);
  if (process.env.TRACCAR_URL) {
    console.log(`Traccar: ${process.env.TRACCAR_URL}`);
  }
});
