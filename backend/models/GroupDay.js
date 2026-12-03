const mongoose = require('mongoose');

const groupDaySchema = new mongoose.Schema({
  _id: String,
  groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
  day: { type: String, required: true },
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  adjustment: { type: Number, enum: [-1, 1], required: true },
  paidAt: Date,
});

groupDaySchema.index({ groupId: 1, day: -1 });

module.exports = mongoose.model('GroupDay', groupDaySchema);
