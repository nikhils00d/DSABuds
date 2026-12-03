const mongoose = require('mongoose');

const buddyRewardSchema = new mongoose.Schema({
  _id: String,
  users: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  paidAt: Date,
});

buddyRewardSchema.index({ users: 1, paidAt: 1 });
buddyRewardSchema.index({ paidAt: 1 });

module.exports = mongoose.model('BuddyReward', buddyRewardSchema);
