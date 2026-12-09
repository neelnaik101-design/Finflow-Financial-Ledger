const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const User = require('./models/User'); 
const Transaction = require('./models/Transaction'); 
const Subscription = require('./models/Subscription'); // <-- ADDED: Subscription Model

const app = express();

app.use(cors()); 
app.use(express.json());

mongoose.connect('mongodb+srv://testuser:FinFlow2026@finflow.k6pi8wz.mongodb.net/?appName=FinFlow')
  .then(() => console.log("✅ MongoDB Connected"))
  .catch(err => console.log("❌ MongoDB Connection Error:", err));

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: 'neelnaik101@gmail.com', pass: 'noaxaducwzdidrxg' },
  tls: { rejectUnauthorized: false }
});

// --- AUTH ROUTES ---
app.post('/api/auth/login', async (req, res) => {   
  const { identifier } = req.body;
  const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
  try {
    await User.findOneAndUpdate({ email: identifier }, { otp: generatedOtp }, { new: true, upsert: true });
    await transporter.sendMail({ from: 'neelnaik101@gmail.com', to: identifier, subject: 'Your FinFlow Security Code', text: `Your OTP is: ${generatedOtp}` });
    res.status(200).json({ success: true });
  } catch (error) { res.status(500).json({ success: false, message: "Login Error" }); }
});

app.post('/api/auth/verify-otp', async (req, res) => {
  const { identifier, otp } = req.body;
  try {
    const user = await User.findOne({ email: identifier });
    if (user && user.otp === otp) {
      user.otp = null; 
      await user.save();
      res.status(200).json({ success: true, email: user.email });
    } else { res.status(400).json({ success: false, message: "Invalid OTP" }); }
  } catch (error) { res.status(500).json({ success: false }); }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const email = req.body.email || req.body.identifier; 
  try {
    if (!email) return res.status(400).json({ success: false, message: "Email is required" });
    await transporter.sendMail({ from: 'neelnaik101@gmail.com', to: email, subject: 'FinFlow Password Reset Request', text: `You have requested a password reset for your FinFlow account.\n\nSince FinFlow uses secure OTP (One-Time Passwords) instead of static passwords, you don't need to reset anything! Just return to the login screen and request a new code.` });
    res.status(200).json({ success: true, message: "Reset instructions sent to your email." });
  } catch (error) { res.status(500).json({ success: false, message: "Failed to send reset email" }); }
});

app.post('/api/auth/register', async (req, res) => {
  const { username, password } = req.body;
  try {
    if (!username || !password) return res.status(400).json({ success: false, message: "Email and password are required" });
    const existingUser = await User.findOne({ $or: [{ email: username }, { username: username }] }); 
    if (existingUser) return res.status(400).json({ success: false, message: "An account with this email already exists." });
    
    const newUser = new User({ username: username, email: username, password: password });
    await newUser.save();
    res.status(201).json({ success: true, message: "Account created successfully" });
  } catch (error) { res.status(500).json({ success: false, message: "Server error during registration." }); }
});

// --- TRANSACTION ROUTES ---

// UPDATED: Filter transactions by userEmail AND workspace
app.get('/api/transactions', async (req, res) => {
  try {
    const userEmail = req.query.email;
    const workspace = req.query.workspace; // <-- ADDED: Read workspace from React
    const query = userEmail ? { userEmail: userEmail } : {};
    
    if (workspace) query.workspace = workspace; // <-- ADDED: Filter database by workspace

    const transactions = await Transaction.find(query).sort({ date: -1 });
    res.status(200).json({ success: true, data: transactions });
  } catch (error) { res.status(500).json({ success: false }); }
});

app.post('/api/transactions', async (req, res) => {
  try {
    const EXCHANGE_RATES = { INR: 1, USD: 83.50, EUR: 90.20, GBP: 105.10, AED: 22.70, CAD: 61.40, AUD: 54.80, JPY: 0.55, SGD: 62.10, CHF: 94.30, CNY: 11.50, HKD: 10.60, SAR: 22.20 };
    const { amount, currency, userEmail } = req.body;
    const rate = EXCHANGE_RATES[currency] || 1;
    const calculatedBaseAmount = amount * rate;

    // req.body already contains the 'workspace' tag sent from React!
    const newTx = new Transaction({ ...req.body, baseAmount: calculatedBaseAmount, userEmail: userEmail });
    await newTx.save();
    res.status(201).json({ success: true, data: newTx });
  } catch (error) { res.status(400).json({ success: false, message: "Failed to add transaction" }); }
});

app.delete('/api/transactions/:id', async (req, res) => {
  try {
    const deletedTx = await Transaction.findByIdAndDelete(req.params.id);
    if (!deletedTx) return res.status(404).json({ success: false, message: "Transaction not found" });
    res.status(200).json({ success: true, message: "Transaction deleted successfully" });
  } catch (error) { res.status(500).json({ success: false, message: "Failed to delete transaction" }); }
});

// Add this route to allow React to update transaction statuses!
app.put('/api/transactions/:id', async (req, res) => {
  try {
    const updatedTx = await Transaction.findByIdAndUpdate(
        req.params.id, 
        { status: req.body.status }, 
        { new: true }
    );
    res.status(200).json({ success: true, data: updatedTx });
  } catch (error) { 
    res.status(500).json({ success: false, message: error.message }); 
  }
});

app.delete('/api/transactions/clear/all', async (req, res) => {
  try {
    await Transaction.deleteMany({});
    res.status(200).json({ success: true, message: "Ledger cleared" });
  } catch (error) { res.status(500).json({ success: false }); }
});

// --- SUBSCRIPTION ROUTES (NEW) ---

app.post('/api/subscriptions', async (req, res) => {
  try {
    const newSub = new Subscription(req.body);
    await newSub.save();
    res.status(201).json({ success: true, data: newSub });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.get('/api/subscriptions', async (req, res) => {
  try {
    const { email, workspace } = req.query;
    const query = { userEmail: email };
    if (workspace) query.workspace = workspace;
    const subs = await Subscription.find(query);
    res.status(200).json({ success: true, data: subs });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.delete('/api/subscriptions/:id', async (req, res) => {
  try {
    const deletedSub = await Subscription.findByIdAndDelete(req.params.id);
    if (!deletedSub) return res.status(404).json({ success: false, message: "Subscription not found" });
    res.status(200).json({ success: true, message: "Subscription deleted successfully" });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

const PORT = 5000;
app.listen(PORT, () => console.log(`🚀 FINFLOW MASTER SERVER RUNNING ON PORT ${PORT}!!!`));