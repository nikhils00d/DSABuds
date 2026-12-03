const mongoose = require('mongoose');

const buddySchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  partner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  pairKey: { type: String, unique: true, sparse: true },
  startedOn: String,
}, { timestamps: true });

module.exports = mongoose.model('Buddy', buddySchema);
