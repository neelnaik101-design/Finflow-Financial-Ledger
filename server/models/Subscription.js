const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  service: { type: String, required: true },
  amount: { type: Number, required: true },
  status: { type: String, required: true },
  usage: { type: String, required: true },
  userEmail: { type: String, required: true },
  workspace: { type: String, default: 'Enterprise Ledger' }
}, { timestamps: true });

module.exports = mongoose.model('Subscription', subscriptionSchema);