import express from "express";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import Profile from "./Profile.js";
import User from "./User.js";
import Match from "./Match.js";   // ✅ ADDED for filtering matched profiles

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

// ✅ UPDATED: Get all user profiles EXCEPT yourself AND EXCEPT mutual matches
router.get("/", authMiddleware, async (req, res) => {
  try {
    const myId = req.user.id;

    // 🔥 Fetch all mutual matches involving this user
    const mutuals = await Match.find({
      $or: [{ liker: myId }, { liked: myId }],
      isMutual: true
    });

    // 🔥 Collect partner IDs to exclude
    const excludeIds = new Set();
    mutuals.forEach((m) => {
      const partner =
        String(m.liker) === String(myId) ? m.liked : m.liker;
      excludeIds.add(String(partner));
    });

    // Always exclude myself too
    excludeIds.add(String(myId));

    // 🔥 Fetch profiles EXCEPT matched & except self
    const profiles = await Profile.find({
      userId: { $nin: Array.from(excludeIds) }
    })
      .populate("userId", "name email")
      .select("userId about skillsHave skillsWant profilePhoto name");

    if (!profiles || profiles.length === 0) {
      return res.json([]); // return empty list, not error
    }

    // Format the response same as your original
    const formattedProfiles = profiles.map((p) => ({
      _id: p._id,
      userId: p.userId?._id?.toString() || null,
      name: p.name || p.userId?.name || "Anonymous",
      about: p.about || "No bio provided yet.",
      skillsHave: p.skillsHave || [],
      skillsWant: p.skillsWant || [],
      profilePhoto: p.profilePhoto || "/default-avatar.png",
    }));

    res.json(formattedProfiles);
  } catch (error) {
    console.error("❌ Error fetching profiles:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// ✅ Get the logged-in user’s own profile
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id }).populate(
      "userId",
      "name email"
    );
    if (!profile)
      return res.status(404).json({ message: "Profile not found" });

    res.json(profile);
  } catch (error) {
    console.error("❌ Error fetching profile:", error);
    res.status(500).json({ message: "Server error", error: error.message });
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
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// 🟣 Handle Like / Match Requests (for SkillSwap)
router.post("/like", authMiddleware, async (req, res) => {
  try {
    const { likedProfileId } = req.body;
    const userId = req.user.id;

    if (!likedProfileId)
      return res.status(400).json({ message: "Liked user ID required" });

    const currentUser = await User.findById(userId);
    const likedUser = await User.findById(likedProfileId);

    if (!currentUser || !likedUser)
      return res.status(404).json({ message: "User not found" });

    if (!currentUser.likes) currentUser.likes = [];
    if (!likedUser.likes) likedUser.likes = [];

    if (!currentUser.likes.includes(likedProfileId)) {
      currentUser.likes.push(likedProfileId);
      await currentUser.save();
    }

    const isMatch = likedUser.likes.includes(userId);

    if (isMatch) {
      const partner = await Profile.findOne({ userId: likedProfileId });

      const io = req.app.get("io");
      if (io) {
        io.emit("match:created", {
          matched: true,
          partner: {
            name: partner?.name || "User",
            profilePhoto: partner?.profilePhoto || "/default-avatar.png",
            id: likedProfileId,
          },
        });
      }

      console.log(`🎉 Match between ${userId} and ${likedProfileId}`);

      return res.json({
        matched: true,
        partner: {
          name: partner?.name || "User",
          profilePhoto: partner?.profilePhoto || "/default-avatar.png",
          id: likedProfileId,
        },
      });
    }

    res.json({ matched: false, message: "Like registered successfully." });
  } catch (error) {
    console.error("❌ Error handling like:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

export default router;
