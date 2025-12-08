import express from "express";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import Profile from "./Profile.js";
import Match from "./Match.js";
import Chat from "./Chat.js";

dotenv.config();
const router = express.Router();

// ------------------------------
// 🔐 AUTH MIDDLEWARE
// ------------------------------
const authMiddleware = (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ message: "No token" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id };
    next();
  } catch {
    res.status(401).json({ message: "Invalid token" });
  }
};

// ------------------------------
// ❤️ LIKE / MATCH LOGIC (UNCHANGED)
// ------------------------------
router.post("/like", authMiddleware, async (req, res) => {
  try {
    const { likedProfileId } = req.body;
    const userId = req.user.id;
    const io = req.app.get("io");

    if (!likedProfileId)
      return res.status(400).json({ message: "likedProfileId required" });

    const existing = await Match.findOne({ liker: userId, liked: likedProfileId });
    if (existing) return res.json({ matched: existing.isMutual, alreadyLiked: true });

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

      if (io) {
        io.to(userId).emit("match:created", {
          matched: true,
          partner: {
            id: likedProfileId,
            name: partnerA?.name,
            profilePhoto: partnerA?.profilePhoto
          }
        });

        io.to(likedProfileId).emit("match:created", {
          matched: true,
          partner: {
            id: userId,
            name: partnerB?.name,
            profilePhoto: partnerB?.profilePhoto
          }
        });
      }

      return res.json({ matched: true });
    }

    res.json({ matched: false });
  } catch (err) {
    console.error("❌ Match Error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ------------------------------
// 💬 FETCH MUTUAL MATCHES (UNCHANGED)
// ------------------------------
router.get("/my-matches", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    const matches = await Match.find({
      $or: [{ liker: userId }, { liked: userId }],
      isMutual: true,
    })
      .populate("liker liked", "name email")
      .sort({ updatedAt: -1 })
      .lean();

    if (!matches.length) return res.json([]);

    const allUserIds = [
      ...new Set(
        matches.flatMap((m) => [
          String(m.liker?._id || m.liker),
          String(m.liked?._id || m.liked),
        ])
      ),
    ];

    const profiles = await Profile.find({ userId: { $in: allUserIds } })
      .select("userId name profilePhoto")
      .lean();

    const profileMap = new Map(
      profiles.map((p) => [String(p.userId), p])
    );

    const hydrated = matches.map((m) => {
      const likerId = String(m.liker?._id || m.liker);
      const likedId = String(m.liked?._id || m.liked);

      return {
        ...m,
        liker: {
          _id: likerId,
          name: profileMap.get(likerId)?.name || "User",
          email: m.liker?.email,
          profilePhoto: profileMap.get(likerId)?.profilePhoto || "/default-avatar.png",
        },
        liked: {
          _id: likedId,
          name: profileMap.get(likedId)?.name || "User",
          email: m.liked?.email,
          profilePhoto: profileMap.get(likedId)?.profilePhoto || "/default-avatar.png",
        },
      };
    });

    res.json(hydrated);
  } catch (err) {
    console.error("❌ Fetch Matches Error:", err);
    res.status(500).json({ message: "Error fetching matches", error: err });
  }
});

// ------------------------------
// 💔 **UNMATCH – FIXED VERSION**
// ------------------------------
router.post("/unmatch", authMiddleware, async (req, res) => {
  try {
    const userIdA = req.user.id;
    const { partnerId: userIdB } = req.body;
    const io = req.app.get("io");

    if (!userIdB)
      return res.status(400).json({ message: "partnerId required" });

    // Delete mutual match
    await Match.deleteMany({
      $or: [
        { liker: userIdA, liked: userIdB },
        { liker: userIdB, liked: userIdA },
      ],
    });

    // Delete chat history
    await Chat.deleteMany({
      $or: [
        { senderId: userIdA, receiverId: userIdB },
        { senderId: userIdB, receiverId: userIdA },
      ],
    });

    console.log(`🗑️ Unmatched ${userIdA} and ${userIdB} + cleared chat`);

    // 🔥 NEW — THIS TRIGGERS THE SOCKET.IO EVENT
    if (io) {
      io.to(userIdA).emit("unmatch:pair", { userIdA, userIdB });
      io.to(userIdB).emit("unmatch:pair", { userIdA, userIdB });
    }

    return res.json({ success: true });
  } catch (err) {
    console.error("❌ Unmatch Error:", err);
    res.status(500).json({ message: "Error unmatching", error: err.message });
  }
});

export default router;
