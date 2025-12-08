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
import Chat from "./Chat.js"; // ✅ Chat model
import dashboardRoutes from "./dashboardRoutes.js";
import userRoutes from "./userRoutes.js";
import matchRoutes from "./matchRoutes.js"; // ✅ Match routes

dotenv.config();
const app = express();
const server = http.createServer(app);

// ✅ Setup Socket.IO
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173", // frontend origin
    methods: ["GET", "POST"],
  },
});

// ✅ Make io available to routes (for real-time match events)
app.set("io", io);

// ✅ Socket.IO connection handling
io.on("connection", (socket) => {
  console.log("🟢 User connected:", socket.id);

  // ✅ Join user’s private room
  socket.on("joinRoom", (userId) => {
    if (userId) {
      socket.join(userId);
      console.log(`👤 User ${userId} joined their private room`);
    }
  });

  // ✅ Handle chat messages (saved to DB + real-time emit)
  socket.on("sendMessage", async ({ senderId, receiverId, message }) => {
    try {
      if (!senderId || !receiverId || !message) return;

      const newMessage = new Chat({ senderId, receiverId, message });
      await newMessage.save(); // 🔐 this keeps full history

      // Emit to receiver in real-time
      io.to(receiverId).emit("receiveMessage", {
        senderId,
        message,
        createdAt: newMessage.createdAt,
      });

      console.log(`💬 ${senderId} → ${receiverId}: ${message}`);
    } catch (error) {
      console.error("❌ Error saving message:", error);
    }
  });

  // ✅ Disconnect
  socket.on("disconnect", () => {
    console.log("🔴 User disconnected:", socket.id);
  });
});

// ✅ Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ✅ Ensure uploads folder exists
if (!fs.existsSync("uploads")) fs.mkdirSync("uploads");

// ✅ Serve uploaded files (images + PDFs)
app.use("/uploads", express.static("uploads"));

// ✅ MongoDB Connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// ✅ Multer setup for file uploads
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

// ✅ REGISTER
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;
    if (password !== confirmPassword)
      return res.status(400).json({ message: "Passwords do not match" });

    const existing = await User.findOne({ email });
    if (existing)
      return res.status(400).json({ message: "Email already registered" });

    const hashed = await bcrypt.hash(password, 10);
    const user = new User({ name, email, password: hashed });
    await user.save();

    res.status(201).json({ message: "Registration successful" });
  } catch (error) {
    console.error("❌ Register Error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ LOGIN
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

    const existingProfile = await Profile.findOne({ userId: user._id });

    res.json({
      message: "Login successful",
      token,
      userId: user._id,
      hasProfile: !!existingProfile,
    });
  } catch (error) {
    console.error("❌ Login Error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ LOGOUT
app.post("/api/logout", (req, res) => {
  res.json({ message: "Logged out successfully" });
});

// ✅ CREATE / UPDATE PROFILE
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

      const formattedSkillsHave = Array.isArray(skillsHave)
        ? skillsHave
        : skillsHave
        ? skillsHave.split(",").map((s) => s.trim())
        : [];

      const formattedSkillsWant = Array.isArray(skillsWant)
        ? skillsWant
        : skillsWant
        ? skillsWant.split(",").map((s) => s.trim())
        : [];

      let profile = await Profile.findOne({ userId });
      const profileData = {
        userId,
        education,
        degree,
        yearCompleted,
        name: name || profile?.name || "Anonymous",
        about: about || profile?.about || "No bio provided yet.",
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
        res.json({
          message: "Profile updated successfully",
          next: "/dashboard",
        });
      } else {
        const newProfile = new Profile(profileData);
        await newProfile.save();
        res.json({
          message: "Profile created successfully",
          next: "/dashboard",
        });
      }
    } catch (error) {
      console.error("❌ Error saving profile:", error);
      res
        .status(500)
        .json({ message: "Error saving profile", error: error.message });
    }
  }
);

// ✅ FETCH PROFILE
app.get("/api/profile/:userId", async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.params.userId });
    if (!profile)
      return res.status(404).json({ message: "Profile not found" });

    res.json({ profile });
  } catch (error) {
    console.error("❌ Fetch Profile Error:", error);
    res.status(500).json({ message: "Error fetching profile", error });
  }
});

// ✅ CHAT HISTORY (for reloading old messages)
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
    console.error("❌ Chat History Error:", error);
    res.status(500).json({ message: "Error fetching chat", error });
  }
});

// ✅ ROUTES
app.use("/api", dashboardRoutes);
app.use("/api/users", userRoutes);
app.use("/api/match", matchRoutes);

// ✅ Start Server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () =>
  console.log(`🚀 Server running on port ${PORT}`)
);
