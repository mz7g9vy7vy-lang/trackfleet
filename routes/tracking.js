const express = require('express');
const db = require('../db/database');

const router = express.Router();
const TRACCAR_URL = process.env.TRACCAR_URL;
const TRACCAR_TOKEN = process.env.TRACCAR_TOKEN;

async function traccarFetch(endpoint) {
  const headers = { Accept: 'application/json' };
  if (TRACCAR_TOKEN) {
    headers.Authorization = `Bearer ${TRACCAR_TOKEN}`;
  }
  const res = await fetch(`${TRACCAR_URL}/api${endpoint}`, { headers });
  if (!res.ok) throw new Error(`Traccar ${res.status}`);
  return res.json();
}

router.get('/positions', async (req, res) => {
  const vehicles = db.prepare('SELECT * FROM vehicles WHERE user_id = ?').all(req.user.id);
  if (!vehicles.length) return res.json([]);

  if (TRACCAR_URL) {
    try {
      const deviceIds = vehicles.filter(v => v.traccar_device_id).map(v => v.traccar_device_id);
      if (!deviceIds.length) return res.json(vehicles.map(v => ({ ...v, lat: 0, lng: 0, speed: 0, status: 'offline' })));
      const positions = await traccarFetch(`/positions?deviceId=${deviceIds.join('&deviceId=')}`);
      const posMap = {};
      positions.forEach(p => { posMap[p.deviceId] = p; });
      const result = vehicles.map(v => {
        const p = posMap[v.traccar_device_id];
        if (!p) return { ...v, lat: 0, lng: 0, speed: 0, status: 'offline', updated: null };
        const age = Date.now() - new Date(p.fixTime).getTime();
        let status = 'offline';
        if (age < 300000) status = p.speed > 2 ? 'moving' : 'stopped';
        return {
          ...v,
          lat: p.latitude,
          lng: p.longitude,
          speed: Math.round(p.speed * 1.852),
          course: p.course,
          status,
          updated: p.fixTime,
          address: p.address || null,
          attributes: p.attributes || {}
        };
      });
      return res.json(result);
    } catch (err) {
      return res.status(502).json({ error: 'Erro ao conectar com Traccar', details: err.message });
    }
  }

  const demo = vehicles.map((v, i) => {
    const statuses = ['moving', 'moving', 'stopped', 'moving', 'moving', 'stopped', 'offline'];
    const status = statuses[i % statuses.length];
    const baseLat = -23.6200 + (Math.random() - 0.5) * 0.02;
    const baseLng = -45.4200 + (Math.random() - 0.5) * 0.02;
    return {
      ...v,
      lat: baseLat,
      lng: baseLng,
      speed: status === 'moving' ? 20 + Math.floor(Math.random() * 60) : 0,
      status,
      updated: new Date().toISOString()
    };
  });
  res.json(demo);
});

router.get('/history/:vehicleId', async (req, res) => {
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ? AND user_id = ?').get(req.params.vehicleId, req.user.id);
  if (!vehicle) return res.status(404).json({ error: 'Veiculo nao encontrado' });

  if (TRACCAR_URL && vehicle.traccar_device_id) {
    try {
      const from = req.query.from || new Date(Date.now() - 86400000).toISOString();
      const to = req.query.to || new Date().toISOString();
      const positions = await traccarFetch(
        `/positions?deviceId=${vehicle.traccar_device_id}&from=${from}&to=${to}`
      );
      return res.json(positions.map(p => ({
        lat: p.latitude,
        lng: p.longitude,
        speed: Math.round(p.speed * 1.852),
        time: p.fixTime
      })));
    } catch (err) {
      return res.status(502).json({ error: 'Erro ao buscar historico', details: err.message });
    }
  }

  res.json([]);
});

router.get('/alerts', (req, res) => {
  const alerts = db.prepare(
    'SELECT a.*, v.plate FROM alerts a JOIN vehicles v ON a.vehicle_id = v.id WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT 50'
  ).all(req.user.id);
  res.json(alerts);
});

module.exports = router;
