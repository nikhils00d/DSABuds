const express = require('express');
const { processMidnightFines } = require('../services/cronService');

const router = express.Router();
router.post('/process-fines', async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.get('Authorization') !== `Bearer ${secret}`) return res.sendStatus(403);
  try {
    await processMidnightFines();
    return res.json({ message: 'Coin settlement completed.' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Coin settlement failed.' });
  }
});

module.exports = router;
