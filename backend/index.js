require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes Placeholder
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'DSA Accountability Backend Running' });
});

// Mount Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/groups', require('./routes/groups'));
app.use('/api/buddies', require('./routes/buddies'));
app.use('/api/leetcode', require('./routes/leetcode'));
app.use('/api/leaderboard', require('./routes/leaderboard'));
app.use('/api/cron', require('./routes/cron'));

// Database Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/dsabuds')
  .then(() => {
    console.log('Connected to MongoDB');
    
    // Initialize scheduled cron jobs (Note: may not run persistently on serverless)
    require('./services/cronService').scheduleCron();
    console.log('Cron jobs scheduled');
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
  });

// Start the server (Required for Railway)
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;
