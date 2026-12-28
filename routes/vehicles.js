const express = require('express');
const db = require('../db/database');

const router = express.Router();

router.get('/', (req, res) => {
  const vehicles = db.prepare('SELECT * FROM vehicles WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json(vehicles);
});

router.post('/', (req, res) => {
  const { plate, model, driver, traccar_device_id } = req.body;
  if (!plate) {
    return res.status(400).json({ error: 'Placa obrigatoria' });
  }
  const limits = { basico: 5, profissional: 20, empresarial: 100 };
  const user = db.prepare('SELECT plan FROM users WHERE id = ?').get(req.user.id);
  const count = db.prepare('SELECT COUNT(*) as c FROM vehicles WHERE user_id = ?').get(req.user.id).c;
  const max = limits[user.plan] || 5;
  if (count >= max) {
    return res.status(403).json({ error: `Limite de ${max} veiculos no plano ${user.plan}. Faca upgrade.` });
  }
  const result = db.prepare(
    'INSERT INTO vehicles (user_id, plate, model, driver, traccar_device_id) VALUES (?, ?, ?, ?, ?)'
  ).run(req.user.id, plate.toUpperCase(), model || null, driver || null, traccar_device_id || null);
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(vehicle);
});

router.put('/:id', (req, res) => {
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!vehicle) return res.status(404).json({ error: 'Veiculo nao encontrado' });
  const { plate, model, driver, traccar_device_id } = req.body;
  db.prepare(
    'UPDATE vehicles SET plate = ?, model = ?, driver = ?, traccar_device_id = ? WHERE id = ?'
  ).run(
    plate ? plate.toUpperCase() : vehicle.plate,
    model !== undefined ? model : vehicle.model,
    driver !== undefined ? driver : vehicle.driver,
    traccar_device_id !== undefined ? traccar_device_id : vehicle.traccar_device_id,
    vehicle.id
  );
  res.json(db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicle.id));
});

router.delete('/:id', (req, res) => {
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!vehicle) return res.status(404).json({ error: 'Veiculo nao encontrado' });
  db.prepare('DELETE FROM vehicles WHERE id = ?').run(vehicle.id);
  res.json({ ok: true });
});

module.exports = router;
