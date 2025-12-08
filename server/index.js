import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import path from "path";
import fs from "fs";
import http from "http";
import { Server } from "socket.io";

import User from "./User.js";
import Profile from "./Profile.js";
import Chat from "./Chat.js"; 
import dashboardRoutes from "./dashboardRoutes.js";
import userRoutes from "./userRoutes.js";
import matchRoutes from "./matchRoutes.js";

dotenv.config();
const app = express();
const server = http.createServer(app);

// ============================
// 🔌  SOCKET.IO INITIALIZATION
// ============================
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "DELETE"],
  },
});

// Make io available everywhere
app.set("io", io);

// ============================
// 🔌 SOCKET.IO CONNECTION
// ============================
io.on("connection", (socket) => {
  console.log("🟢 User connected:", socket.id);

  // Join user's room
  socket.on("joinRoom", (userId) => {
    if (userId) {
      socket.join(userId);
      console.log(`👤 User ${userId} joined their private room`);
    }
  });

  // ============= CHAT MESSAGE HANDLER =============
  socket.on("sendMessage", async ({ senderId, receiverId, message }) => {
    try {
      if (!senderId || !receiverId || !message) return;

      const newMessage = new Chat({ senderId, receiverId, message });
      await newMessage.save();

      const payload = {
        _id: newMessage._id,
        senderId,
        receiverId,
        message,
        createdAt: newMessage.createdAt,
        seen: newMessage.seen || false,
      };

      io.to(receiverId).emit("receiveMessage", payload);
      io.to(senderId).emit("receiveMessage", payload);

      console.log(`💬 ${senderId} → ${receiverId}: ${message}`);
    } catch (error) {
      console.error("❌ Error saving message:", error);
    }
  });

  // ============= MARK MESSAGES AS SEEN =============
  socket.on("markMessagesSeen", async ({ viewerId, partnerId }) => {
    try {
      if (!viewerId || !partnerId) return;

      const seenAt = new Date();

      await Chat.updateMany(
        { senderId: partnerId, receiverId: viewerId, seen: { $ne: true } },
        { $set: { seen: true, seenAt } }
      );

      io.to(partnerId).emit("messagesSeenUpdate", {
        viewerId,
        partnerId,
        seenAt,
      });
    } catch (error) {
      console.error("❌ Error marking messages as seen:", error);
    }
  });

  // ============= CLEAR CHAT (optional via socket) =============
  socket.on("clearConversation", async ({ userId, partnerId }) => {
    try {
      if (!userId || !partnerId) return;

      await Chat.deleteMany({
        $or: [
          { senderId: userId, receiverId: partnerId },
          { senderId: partnerId, receiverId: userId },
        ],
      });

      console.log(`🧹 [socket] Cleared chat between ${userId} and ${partnerId}`);

      io.to(userId).emit("conversationCleared", { userId, partnerId });
      io.to(partnerId).emit("conversationCleared", { userId, partnerId });
    } catch (error) {
      console.error("❌ clearConversation error:", error);
    }
  });

  // ======================================================
  // 💔 **UNMATCH EVENT — BROADCAST TO BOTH USERS**
  // ======================================================
  socket.on("unmatchUsers", ({ userIdA, userIdB }) => {
    if (!userIdA || !userIdB) return;

    console.log(`💔 Unmatch event received for ${userIdA} & ${userIdB}`);

    // Notify both accounts instantly
    io.to(userIdA).emit("unmatch:pair", { userIdA, userIdB });
    io.to(userIdB).emit("unmatch:pair", { userIdA, userIdB });
  });

  // Disconnect
  socket.on("disconnect", () => {
    console.log("🔴 User disconnected:", socket.id);
  });
});

// ============================
// EXPRESS MIDDLEWARE
// ============================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Upload directory
if (!fs.existsSync("uploads")) fs.mkdirSync("uploads");
app.use("/uploads", express.static("uploads"));

// ============================
// MONGO CONNECTION
// ============================
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// ============================
// MULTER FILE UPLOAD HANDLER
// ============================
const storage = multer.diskStorage({
  destination: "uploads/",
  filename: (req, file, cb) =>
    cb(null, Date.now() + path.extname(file.originalname)),
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/jpg",
      "image/webp",
    ];
    if (!allowed.includes(file.mimetype))
      cb(new Error("Only PDF and image files allowed"));
    else cb(null, true);
  },
});

// ============================
// AUTH ROUTES
// ============================
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;
    if (password !== confirmPassword)
      return res.status(400).json({ message: "Passwords do not match" });

    const existing = await User.findOne({ email });
    if (existing)
      return res.status(400).json({ message: "Email already registered" });

    const hashed = await bcrypt.hash(password, 10);

    await new User({ name, email, password: hashed }).save();

    res.status(201).json({ message: "Registration successful" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user)
      return res.status(400).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(400).json({ message: "Invalid credentials" });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    const profile = await Profile.findOne({ userId: user._id });

    res.json({
      message: "Login successful",
      token,
      userId: user._id,
      hasProfile: !!profile,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

// ============================
// PROFILE ROUTES
// ============================
app.post(
  "/api/profile",
  upload.fields([
    { name: "document", maxCount: 1 },
    { name: "profilePhoto", maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const {
        userId,
        education,
        degree,
        yearCompleted,
        skillsHave,
        skillsWant,
        name,
        about,
        age,
      } = req.body;

      if (!userId)
        return res.status(400).json({ message: "Missing userId" });

      let profile = await Profile.findOne({ userId });

      const formattedSkillsHave = Array.isArray(skillsHave)
        ? skillsHave
        : skillsHave?.split(",").map((s) => s.trim()) || [];

      const formattedSkillsWant = Array.isArray(skillsWant)
        ? skillsWant
        : skillsWant?.split(",").map((s) => s.trim()) || [];

      const profileData = {
        userId,
        education,
        degree,
        yearCompleted,
        name: name || profile?.name || "Anonymous",
        about: about || profile?.about || "No bio yet",
        age,
        skillsHave: formattedSkillsHave,
        skillsWant: formattedSkillsWant,
        document: req.files?.document
          ? `/uploads/${req.files.document[0].filename}`
          : profile?.document,
        profilePhoto: req.files?.profilePhoto
          ? `/uploads/${req.files.profilePhoto[0].filename}`
          : profile?.profilePhoto || "/default-avatar.png",
      };

      if (profile) {
        Object.assign(profile, profileData);
        await profile.save();
        return res.json({ message: "Profile updated", next: "/dashboard" });
      }

      await new Profile(profileData).save();
      res.json({ message: "Profile created", next: "/dashboard" });
    } catch (error) {
      res.status(500).json({ message: "Profile save error" });
    }
  }
);

app.get("/api/profile/:userId", async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.params.userId });
    if (!profile)
      return res.status(404).json({ message: "Profile not found" });

    res.json({ profile });
  } catch (error) {
    res.status(500).json({ message: "Profile fetch error" });
  }
});

// ============================
// CHAT ROUTES
// ============================
app.get("/api/chat/:senderId/:receiverId", async (req, res) => {
  try {
    const { senderId, receiverId } = req.params;

    const messages = await Chat.find({
      $or: [
        { senderId, receiverId },
        { senderId: receiverId, receiverId: senderId },
      ],
    }).sort({ createdAt: 1 });

    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: "Chat fetch error" });
  }
});

app.delete("/api/chat/:userId/:partnerId", async (req, res) => {
  try {
    const { userId, partnerId } = req.params;

    await Chat.deleteMany({
      $or: [
        { senderId: userId, receiverId: partnerId },
        { senderId: partnerId, receiverId: userId },
      ],
    });

    const ioInstance = req.app.get("io");
    if (ioInstance) {
      ioInstance.to(userId).emit("conversationCleared", { userId, partnerId });
      ioInstance
        .to(partnerId)
        .emit("conversationCleared", { userId, partnerId });
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: "Chat clear error" });
  }
});

// ============================
// ROUTING
// ============================
app.use("/api", dashboardRoutes);
app.use("/api/users", userRoutes);
app.use("/api/match", matchRoutes);

// ============================
// START SERVER
// ============================
const PORT = process.env.PORT || 5000;
server.listen(PORT, () =>
  console.log(`🚀 Server running on port ${PORT}`)
);
