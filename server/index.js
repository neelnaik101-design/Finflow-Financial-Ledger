// require('dotenv').config();
// const express = require('express');
// const mongoose = require('mongoose');
// const cors = require('cors');

// // --- IMPORT MODELS & ROUTES ---
// const authRoutes = require('./Routes/authRoutes');
// const Transaction = require('./models/Transaction'); 
// const Subscription = require('./models/Subscription'); 

// const app = express();
// const PORT = process.env.PORT || 5000;

// // --- MIDDLEWARE ---
// app.use(cors());
// app.use(express.json());

// // --- MONGODB ATLAS CONNECTION ---
// mongoose.connect(process.env.MONGO_URI)
//   .then(() => {
//     console.log("✅ Hooray! FinFlow is connected to MongoDB Atlas!");
//   })
//   .catch((err) => {
//     console.log("❌ Oh no! Connection Error:", err.message);
//   });

// // ==========================================
// //                 API ROUTES
// // ==========================================

// // 1. Authentication Routes (Login/Signup)
// app.use('/api/auth', authRoutes);

// // 2. Transaction (Ledger) Routes
// app.post('/api/transactions', async (req, res) => {
//   try {
//     const newTx = new Transaction(req.body);
//     await newTx.save();
//     res.status(201).json({ success: true, data: newTx });
//   } catch (error) { res.status(500).json({ success: false, message: error.message }); }
// });

// app.get('/api/transactions', async (req, res) => {
//   try {
//     const { email, workspace } = req.query;
//     const query = { userEmail: email };
//     if (workspace) query.workspace = workspace;
    
//     const transactions = await Transaction.find(query).sort({ date: -1 });
//     res.status(200).json({ success: true, data: transactions });
//   } catch (error) { res.status(500).json({ success: false, message: error.message }); }
// });

// app.delete('/api/transactions/:id', async (req, res) => {
//   try {
//     await Transaction.findByIdAndDelete(req.params.id);
//     res.status(200).json({ success: true, message: 'Transaction Deleted' });
//   } catch (error) { res.status(500).json({ success: false, message: error.message }); }
// });

// // 3. Subscription Routes
// app.post('/api/subscriptions', async (req, res) => {
//   console.log("📢 Backend Received Subscription Request:", req.body); // <-- TRACER LOG
//   try {
//     const newSub = new Subscription(req.body);
//     await newSub.save();
//     console.log("✅ Subscription Perfectly Saved to Atlas!"); // <-- TRACER LOG
//     res.status(201).json({ success: true, data: newSub });
//   } catch (error) { 
//     console.log("❌ Backend Error:", error.message);
//     res.status(500).json({ success: false, message: error.message }); 
//   }
// });

// app.get('/api/subscriptions', async (req, res) => {
//   try {
//     const { email, workspace } = req.query;
//     const query = { userEmail: email };
//     if (workspace) query.workspace = workspace;

//     const subs = await Subscription.find(query);
//     res.status(200).json({ success: true, data: subs });
//   } catch (error) { res.status(500).json({ success: false, message: error.message }); }
// });

// app.delete('/api/subscriptions/:id', async (req, res) => {
//   try {
//     await Subscription.findByIdAndDelete(req.params.id);
//     res.status(200).json({ success: true, message: 'Subscription Deleted' });
//   } catch (error) { res.status(500).json({ success: false, message: error.message }); }
// });

// // ==========================================

// // Server Health Check
// app.get('/', (req, res) => {
//   res.send('FinFlow Server is officially live and routing traffic...');
// });

// // --- START SERVER ---
// app.listen(PORT, () => {
//   console.log(`🚀 FINFLOW SERVER V2 UPDATED & RUNNING ON PORT ${PORT}!!!`); // <-- TRACER LOG
// });
//////////////////////////////////////////////////////////////////////////////////////////////////////////
// require('dotenv').config();
// const express = require('express');
// const mongoose = require('mongoose');
// const cors = require('cors');

// // --- IMPORT MODELS & ROUTES ---
// const authRoutes = require('./Routes/authRoutes');
// const Transaction = require('./models/Transaction'); 
// const Subscription = require('./models/Subscription'); 

// const app = express();
// const PORT = process.env.PORT || 5000;

// // --- MIDDLEWARE ---
// app.use(cors());
// app.use(express.json());

// // --- MONGODB ATLAS CONNECTION ---
// mongoose.connect(process.env.MONGO_URI)
//   .then(() => {
//     console.log("✅ FINFLOW DATABASE CONNECTED!");
//   })
//   .catch((err) => {
//     console.log("❌ CONNECTION ERROR:", err.message);
//   });

// // ==========================================
// //                 API ROUTES
// // ==========================================

// // 1. Authentication Routes 
// app.use('/api/auth', authRoutes);

// // 2. Transaction (Ledger) Routes
// app.post('/api/transactions', async (req, res) => {
//   try {
//     const newTx = new Transaction(req.body);
//     await newTx.save();
//     res.status(201).json({ success: true, data: newTx });
//   } catch (error) { res.status(500).json({ success: false, message: error.message }); }
// });

// app.get('/api/transactions', async (req, res) => {
//   try {
//     const { email, workspace } = req.query;
//     const query = { userEmail: email };
//     if (workspace) query.workspace = workspace;
    
//     const transactions = await Transaction.find(query).sort({ date: -1 });
//     res.status(200).json({ success: true, data: transactions });
//   } catch (error) { res.status(500).json({ success: false, message: error.message }); }
// });

// app.delete('/api/transactions/:id', async (req, res) => {
//   try {
//     await Transaction.findByIdAndDelete(req.params.id);
//     res.status(200).json({ success: true, message: 'Transaction Deleted' });
//   } catch (error) { res.status(500).json({ success: false, message: error.message }); }
// });

// // 3. Subscription Routes (THESE ARE THE ONES 404ing)
// app.post('/api/subscriptions', async (req, res) => {
//   console.log("--> Receiving Subscription Data:", req.body); // Tracer
//   try {
//     const newSub = new Subscription(req.body);
//     await newSub.save();
//     res.status(201).json({ success: true, data: newSub });
//   } catch (error) { res.status(500).json({ success: false, message: error.message }); }
// });

// app.get('/api/subscriptions', async (req, res) => {
//   try {
//     const { email, workspace } = req.query;
//     const query = { userEmail: email };
//     if (workspace) query.workspace = workspace;

//     const subs = await Subscription.find(query);
//     res.status(200).json({ success: true, data: subs });
//   } catch (error) { res.status(500).json({ success: false, message: error.message }); }
// });

// app.delete('/api/subscriptions/:id', async (req, res) => {
//   try {
//     await Subscription.findByIdAndDelete(req.params.id);
//     res.status(200).json({ success: true, message: 'Subscription Deleted' });
//   } catch (error) { res.status(500).json({ success: false, message: error.message }); }
// });

// // ==========================================

// // --- START SERVER ---
// app.listen(PORT, () => {
//   console.log(`
//   ==========================================
//   🚀 NEW SUBSCRIPTION ROUTES ARE ACTIVE!!!
//   🚀 SERVER RUNNING ON PORT ${PORT}
//   ==========================================
//   `);
// });
///////////////////////////////////////////////////////////////////////////////////////////////////
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const authRoutes = require('./Routes/authRoutes');
const Transaction = require('./models/Transaction'); 
const Subscription = require('./models/Subscription'); 

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ FINFLOW DATABASE CONNECTED!"))
  .catch((err) => console.log("❌ CONNECTION ERROR:", err.message));

// --- ROUTES ---
app.use('/api/auth', authRoutes);

app.post('/api/transactions', async (req, res) => {
  try {
    const newTx = new Transaction(req.body);
    await newTx.save();
    res.status(201).json({ success: true, data: newTx });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.get('/api/transactions', async (req, res) => {
  try {
    const { email, workspace } = req.query;
    const query = { userEmail: email };
    if (workspace) query.workspace = workspace;
    const transactions = await Transaction.find(query).sort({ date: -1 });
    res.status(200).json({ success: true, data: transactions });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.delete('/api/transactions/:id', async (req, res) => {
  try {
    await Transaction.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Transaction Deleted' });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

// --- THE MISSING SUBSCRIPTION ROUTES ---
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
    await Subscription.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Subscription Deleted' });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.listen(PORT, () => {
  console.log(`🚀 YES! THE CORRECT FILE IS RUNNING ON PORT ${PORT}!!!`);
});