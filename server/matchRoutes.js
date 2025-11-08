import express from "express";
import jwt from "jsonwebtoken";
import Profile from "./Profile.js";
import Match from "./Match.js"; // ✅ new Match model

const router = express.Router();

// ✅ Middleware for authentication
const authMiddleware = (req, res, next) => {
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

// ✅ Like another user (and check for mutual match)
router.post("/like", authMiddleware, async (req, res) => {
  try {
    const { likedProfileId } = req.body;
    const userId = req.user.id;

    if (!likedProfileId)
      return res.status(400).json({ message: "likedProfileId is required" });

    // ✅ Check if already liked before
    const existingLike = await Match.findOne({
      liker: userId,
      liked: likedProfileId,
    });

    if (existingLike)
      return res.json({ matched: existingLike.isMutual, alreadyLiked: true });

    // ✅ Create a new like entry
    const newLike = new Match({ liker: userId, liked: likedProfileId });
    await newLike.save();

    // ✅ Check if the other user liked back
    const reverseLike = await Match.findOne({
      liker: likedProfileId,
      liked: userId,
    });

    if (reverseLike) {
      // ✅ Update both records to mutual
      newLike.isMutual = true;
      reverseLike.isMutual = true;
      await newLike.save();
      await reverseLike.save();

      // ✅ Find the matched partner's profile
      const partner = await Profile.findOne({ userId: likedProfileId });

      // ✅ Emit match event to both users in real-time
      if (req.io) {
        req.io.emit("match:created", {
          matched: true,
          partner: {
            name: partner?.name || "User",
            profilePhoto: partner?.profilePhoto || "/default-avatar.png",
            id: likedProfileId,
          },
        });
      }

      console.log(`🎉 Mutual match between ${userId} and ${likedProfileId}`);

      return res.json({
        matched: true,
        partner: {
          name: partner?.name || "User",
          profilePhoto: partner?.profilePhoto || "/default-avatar.png",
          id: likedProfileId,
        },
      });
    }

    res.json({ matched: false });
  } catch (error) {
    console.error("❌ Match error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// ✅ Fetch all matches for the logged-in user
router.get("/my-matches", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const mutualMatches = await Match.find({
      $or: [{ liker: userId }, { liked: userId }],
      isMutual: true,
    })
      .populate("liker liked", "name email")
      .sort({ updatedAt: -1 });

    res.json(mutualMatches);
  } catch (error) {
    console.error("❌ Error fetching matches:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

export default router;
