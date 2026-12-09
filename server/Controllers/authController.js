const User = require('../models/User');
const bcrypt = require('bcryptjs');

// --- REGISTER (SIGN UP) ---
exports.registerUser = async (req, res) => {
  try {
    const { username, password } = req.body;
    const userExists = await User.findOne({ username });
    if (userExists) return res.status(400).json({ message: "Username taken" });

    const user = new User({ username, password });
    await user.save();

    res.status(201).json({ message: "Account Created!", username: user.username });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// --- LOGIN ---
exports.loginUser = async (req, res) => {
  try {
    const { identifier, password } = req.body;
    const user = await User.findOne({ username: identifier });
    if (!user) return res.status(404).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: "Invalid credentials" });

    res.status(200).json({ message: "Login successful" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};