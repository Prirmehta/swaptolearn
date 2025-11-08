import express from "express";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import Profile from "./Profile.js";
import User from "./User.js";

dotenv.config();
const router = express.Router();

// ✅ Middleware to verify JWT token
const authMiddleware = async (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", "");
  if (!token)
    return res.status(401).json({ message: "No token, authorization denied" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id };
    next();
  } catch (error) {
    console.error("❌ Invalid token:", error);
    res.status(401).json({ message: "Invalid token" });
  }
};

// ✅ Get all user profiles (except the logged-in one)
router.get("/", authMiddleware, async (req, res) => {
  try {
    const profiles = await Profile.find({ userId: { $ne: req.user.id } })
      .populate("userId", "name")
      .select("about skillsHave skillsWant profilePhoto name");

    if (!profiles || profiles.length === 0) {
      return res.status(404).json({ message: "No profiles found" });
    }

    const formattedProfiles = profiles.map((p) => ({
      _id: p._id,
      name: p.name || p.userId?.name || "Anonymous",
      about: p.about || "No bio provided yet.",
      skillsHave: p.skillsHave || [],
      skillsWant: p.skillsWant || [],
      profilePhoto: p.profilePhoto || "/default-avatar.png",
    }));

    res.json(formattedProfiles);
  } catch (error) {
    console.error("❌ Error fetching profiles:", error);
    res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
});

// ✅ Get the logged-in user’s own profile
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id }).populate(
      "userId",
      "name"
    );
    if (!profile)
      return res.status(404).json({ message: "Profile not found" });

    res.json(profile);
  } catch (error) {
    console.error("❌ Error fetching profile:", error);
    res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
});

// ✅ Update current user's profile info
router.put("/update", authMiddleware, async (req, res) => {
  try {
    const { name, about, skillsHave, skillsWant, profilePhoto } = req.body;

    const updatedProfile = await Profile.findOneAndUpdate(
      { userId: req.user.id },
      { name, about, skillsHave, skillsWant, profilePhoto },
      { new: true }
    );

    if (!updatedProfile)
      return res.status(404).json({ message: "Profile not found" });

    res.json({
      message: "Profile updated successfully",
      profile: updatedProfile,
    });
  } catch (error) {
    console.error("❌ Error updating profile:", error);
    res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
});


// 🟣 NEW: Handle Like / Match Requests (for SkillSwap matching)
router.post("/like", authMiddleware, async (req, res) => {
  try {
    const { likedUserId } = req.body;

    if (!likedUserId)
      return res.status(400).json({ message: "Liked user ID is required" });

    const currentUser = await User.findById(req.user.id);
    const likedUser = await User.findById(likedUserId);

    if (!currentUser || !likedUser)
      return res.status(404).json({ message: "User not found" });

    // ✅ Add liked user to "likes" array
    if (!currentUser.likes) currentUser.likes = [];
    if (!currentUser.likes.includes(likedUserId)) {
      currentUser.likes.push(likedUserId);
      await currentUser.save();
    }

    // ✅ Check if mutual like exists
    const isMatch = likedUser.likes && likedUser.likes.includes(req.user.id);

    if (isMatch) {
      // ✅ Emit match event via Socket.IO
      if (req.app.get("io")) {
        const io = req.app.get("io");
        io.emit("newMatch", {
          users: [req.user.id, likedUserId],
          message: "It’s a match! Let’s chat and start learning together!",
        });
      }

      return res.json({
        match: true,
        message: "It’s a match! You both liked each other.",
      });
    }

    res.json({ match: false, message: "Like registered successfully." });
  } catch (error) {
    console.error("❌ Error handling like:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

export default router;
