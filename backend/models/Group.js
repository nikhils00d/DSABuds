const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema({
  groupName: {
    type: String,
    required: true,
    trim: true
  },
  groupCode: {
    type: String,
    required: true,
    unique: true,
    length: 7
  },
  members: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  lastGroupDay: String,
  membershipChanges: [new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    effectiveOn: { type: String, required: true },
    joined: { type: Boolean, required: true },
  }, { _id: false })],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, { timestamps: true });

groupSchema.index({ members: 1 });

module.exports = mongoose.model('Group', groupSchema);
