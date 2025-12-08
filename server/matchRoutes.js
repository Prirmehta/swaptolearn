import express from "express";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import Profile from "./Profile.js";
import Match from "./Match.js";

dotenv.config();
const router = express.Router();

// ✅ Auth middleware
const authMiddleware = (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ message: "No token" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id };
    next();
  } catch (err) {
    res.status(401).json({ message: "Invalid token" });
  }
};

// ✅ Like and match logic
router.post("/like", authMiddleware, async (req, res) => {
  try {
    const { likedProfileId } = req.body;
    const userId = req.user.id;
    const io = req.app.get("io");

    if (!likedProfileId)
      return res.status(400).json({ message: "likedProfileId required" });

    // check if already liked
    const existing = await Match.findOne({ liker: userId, liked: likedProfileId });
    if (existing)
      return res.json({ matched: existing.isMutual, alreadyLiked: true });

    const newLike = new Match({ liker: userId, liked: likedProfileId });
    await newLike.save();

    const reverse = await Match.findOne({ liker: likedProfileId, liked: userId });

    if (reverse) {
      newLike.isMutual = true;
      reverse.isMutual = true;
      await newLike.save();
      await reverse.save();

      const [partnerA, partnerB] = await Promise.all([
        Profile.findOne({ userId: likedProfileId }),
        Profile.findOne({ userId }),
      ]);

      console.log(`🎉 Mutual match between ${userId} and ${likedProfileId}`);

      // ✅ emit to *both users* in their private socket rooms
      if (io) {
        console.log("📡 Emitting to both users’ rooms...");
        io.to(userId).emit("match:created", {
          matched: true,
          userId,
          likedUserId: likedProfileId,
          partner: {
            id: likedProfileId,
            name: partnerA?.name || "User",
            profilePhoto: partnerA?.profilePhoto || "/default-avatar.png",
          },
        });

        io.to(likedProfileId).emit("match:created", {
          matched: true,
          userId: likedProfileId,
          likedUserId: userId,
          partner: {
            id: userId,
            name: partnerB?.name || "User",
            profilePhoto: partnerB?.profilePhoto || "/default-avatar.png",
          },
        });
      }

      return res.json({
        matched: true,
        partner: {
          id: likedProfileId,
          name: partnerA?.name || "User",
          profilePhoto: partnerA?.profilePhoto || "/default-avatar.png",
        },
      });
    }

    res.json({ matched: false });
  } catch (err) {
    console.error("❌ Match Error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ✅ Mutual matches
router.get("/my-matches", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const matches = await Match.find({
      $or: [{ liker: userId }, { liked: userId }],
      isMutual: true,
    })
      .populate("liker liked", "name email")
      .sort({ updatedAt: -1 });
    res.json(matches);
  } catch (err) {
    console.error("❌ Fetch Matches Error:", err);
    res.status(500).json({ message: "Error fetching matches", error: err });
  }
});

// ✅ UNMATCH (remove mutual match so it disappears from chat & my-matches)
router.post("/unmatch", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { partnerId } = req.body;

    if (!partnerId) {
      return res.status(400).json({ message: "partnerId required" });
    }

    // delete both directions of the match
    await Match.deleteMany({
      $or: [
        { liker: userId, liked: partnerId },
        { liker: partnerId, liked: userId },
      ],
    });

    console.log(`🗑️ Unmatched users ${userId} and ${partnerId}`);

    return res.json({ success: true, message: "Unmatched successfully" });
  } catch (err) {
    console.error("❌ Unmatch Error:", err);
    res.status(500).json({ message: "Error unmatching", error: err.message });
  }
});

export default router;
