const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: { 
    type: String, 
    required: true, 
    unique: true, 
    trim: true 
  },
  // --- ADDED MISSING FIELDS ---
  email: { 
    type: String, 
    required: true, 
    unique: true,
    lowercase: true 
  },
  password: { 
    type: String, 
    required: true,
    minlength: 8 
  },
  otp: { 
    type: String 
  },
  otpExpires: { 
    type: Date 
  }
  // ----------------------------
}, { timestamps: true });


// --- HASH PASSWORD BEFORE SAVING ---
userSchema.pre('save', async function () {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified('password')) return;

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  } catch (error) {
    throw error; 
  }
});

module.exports = mongoose.model('User', userSchema);