const User = require('../models/User');

function applyCoinAdjustment(userId, marker, amount) {
  // The receipt and balance change share one atomic update, including on retries.
  return User.updateOne(
    { _id: userId, [marker]: { $exists: false } },
    [{ $set: {
      [marker]: true,
      coins: { $add: [{ $ifNull: ['$coins', 100] }, amount] },
      gameRevision: { $add: [{ $ifNull: ['$gameRevision', 0] }, 1] },
    } }],
    { updatePipeline: true },
  );
}

module.exports = { applyCoinAdjustment };
