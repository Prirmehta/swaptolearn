import express from "express";
import User from "./User.js";
import Profile from "./Profile.js";
import jwt from "jsonwebtoken";

const router = express.Router();

// ✅ Middleware to verify JWT
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "No token provided" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // store user info in request
    next();
  } catch {
    return res.status(403).json({ message: "Invalid token" });
  }
};

// ✅ Route to get all profiles except the logged-in user
router.get("/dashboard", verifyToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const allProfiles = await Profile.find({ userId: { $ne: userId } });
    res.json({ profiles: allProfiles });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch profiles", error });
  }
});

// ✅ Route to get the logged-in user's own profile
router.get("/myprofile", verifyToken, async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id });
    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: "Error fetching user profile" });
  }
});

export default router;
