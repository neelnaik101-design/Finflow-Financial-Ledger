const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  description: { type: String, required: true },
  client: { type: String, required: true },
  category: { type: String, required: true },
  amount: { type: Number, required: true }, 
  currency: { type: String, default: 'INR' }, 
  baseAmount: { type: Number, required: true }, 
  type: { type: String, enum: ['up', 'down'], required: true },
  date: { type: Date, default: Date.now },
  addedBy: { type: String, default: 'System' },
  userEmail: { type: String, required: true },
  
  // ---> ADDED THESE TWO FIELDS <---
  status: { type: String, default: 'Paid' },
  workspace: { type: String, default: 'Enterprise Ledger' } 
});

module.exports = mongoose.model('Transaction', transactionSchema);