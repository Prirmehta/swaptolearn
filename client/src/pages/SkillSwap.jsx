import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { Button, Spinner, Badge, Modal } from "react-bootstrap";
import { HeartFill, XCircleFill } from "react-bootstrap-icons";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";

function SkillSwap() {
  const [profiles, setProfiles] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showMatch, setShowMatch] = useState(false);
  const [matchedWith, setMatchedWith] = useState(null);

  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem("token"), []);

  // ✅ Setup socket connection
  const socket = useMemo(() => {
    if (!token) return null;
    return io("http://localhost:5000", {
      transports: ["websocket"],
      auth: { token },
    });
  }, [token]);

  useEffect(() => {
    if (!socket) return;
    socket.on("connect", () => console.log("🔌 Connected to socket server"));
    socket.on("disconnect", () => console.log("❌ Disconnected from socket"));

    // ✅ Listen for real-time match
    socket.on("match:created", (payload) => {
      console.log("🎉 Real-time match:", payload);
      setMatchedWith(payload?.partner);
      setShowMatch(true);
    });

    return () => {
      socket.off("match:created");
      socket.disconnect();
    };
  }, [socket]);

  // ✅ Fetch all user profiles except logged-in
  useEffect(() => {
    const fetchProfiles = async () => {
      try {
        const { data } = await axios.get("http://localhost:5000/api/users", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setProfiles(data);
      } catch (err) {
        console.error("❌ Error fetching profiles:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfiles();
  }, [token]);

  // ✅ Handle Like / Dislike
  const handleSwipe = async (direction) => {
    if (direction === "right") {
      const likedProfile = profiles[currentIndex];
      try {
        const res = await axios.post(
          "http://localhost:5000/api/match/like",
          { likedProfileId: likedProfile._id },
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (res.data?.matched && res.data?.partner) {
          setMatchedWith(res.data.partner);
          setShowMatch(true);
        }
      } catch (err) {
        console.error("❌ Error liking user:", err);
      }
    }

    setCurrentIndex((prev) => prev + 1);
  };

  const gotoChat = () => {
    setShowMatch(false);
    navigate("/dashboard?section=chat");
  };

  // ✅ Loading spinner
  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100 bg-light">
        <Spinner animation="border" variant="primary" />
      </div>
    );
  }

  // ✅ When all profiles are swiped
  if (currentIndex >= profiles.length) {
    return (
      <div
        className="text-center mt-5"
        style={{ color: "#4a4a4a", fontFamily: "Inter, sans-serif" }}
      >
        <h4>🎉 You’ve viewed all profiles!</h4>
        <p className="text-muted">Check back later for more learners.</p>
      </div>
    );
  }

  const currentProfile = profiles[currentIndex];

  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center vh-100"
      style={{
        background: "linear-gradient(135deg, #e6f0ff, #f9f9ff, #f3f0ff)",
        fontFamily: "Inter, sans-serif",
        overflow: "hidden",
      }}
    >
      <AnimatePresence>
        <motion.div
          key={currentProfile._id}
          initial={{ opacity: 0, y: 40, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -40, scale: 0.95 }}
          transition={{ duration: 0.3 }}
          className="p-4 shadow-lg"
          style={{
            width: "490px",
            background: "rgba(255, 255, 255, 0.35)",
            borderRadius: "24px",
            backdropFilter: "blur(15px)",
            boxShadow: "0 8px 20px rgba(0,0,0,0.12)",
            border: "1px solid rgba(255,255,255,0.4)",
            textAlign: "center",
            color: "#333",
          }}
        >
          {/* Profile Image */}
          <motion.img
            src={
              currentProfile.profilePhoto
                ? `http://localhost:5000${currentProfile.profilePhoto}`
                : "/default-avatar.png"
            }
            alt={currentProfile.name || "User"}
            className="rounded-circle mx-auto d-block mb-3"
            whileHover={{ scale: 1.05 }}
            style={{
              width: "120px",
              height: "120px",
              objectFit: "cover",
              border: "4px solid rgba(147,112,219,0.6)",
              boxShadow: "0 4px 12px rgba(147,112,219,0.3)",
            }}
          />

          {/* Name */}
          <h4
            className="fw-bold mb-1"
            style={{
              color: "#4a148c",
              textTransform: "capitalize",
              fontSize: "1.3rem",
            }}
          >
            {currentProfile.name || "Anonymous"}
          </h4>

          {/* Bio */}
          <p
            className="text-muted mb-4"
            style={{
              fontSize: "0.95rem",
              lineHeight: "1.4",
              padding: "0 15px",
            }}
          >
            {currentProfile.about || "No bio provided yet."}
          </p>

          {/* Skills They Know */}
          <div
            className="p-3 rounded-4 mb-4"
            style={{
              background: "rgba(230, 220, 255, 0.4)",
              border: "1px solid rgba(170, 140, 255, 0.2)",
            }}
          >
            <h6
              className="fw-semibold mb-2"
              style={{ color: "#5b21b6", fontSize: "0.95rem" }}
            >
              Skills They Know
            </h6>
            <div>
              {currentProfile.skillsHave?.length ? (
                currentProfile.skillsHave.map((skill, i) => (
                  <Badge
                    key={i}
                    bg="light"
                    text="dark"
                    className="me-2 mb-2 px-2 py-1"
                    style={{
                      border: "1px solid #7c3aed",
                      color: "#4c1d95",
                      fontWeight: "500",
                      borderRadius: "12px",
                    }}
                  >
                    {skill}
                  </Badge>
                ))
              ) : (
                <p className="text-secondary mb-0">Not mentioned</p>
              )}
            </div>
          </div>

          {/* Skills to Learn */}
          <div
            className="p-3 rounded-4 mb-4"
            style={{
              background: "rgba(200, 245, 245, 0.4)",
              border: "1px solid rgba(120, 200, 200, 0.3)",
            }}
          >
            <h6
              className="fw-semibold mb-2"
              style={{ color: "#00796b", fontSize: "0.95rem" }}
            >
              Skills They Want to Learn
            </h6>
            <div>
              {currentProfile.skillsWant?.length ? (
                currentProfile.skillsWant.map((skill, i) => (
                  <Badge
                    key={i}
                    bg="light"
                    text="dark"
                    className="me-2 mb-2 px-2 py-1"
                    style={{
                      border: "1px solid #26a69a",
                      color: "#004d40",
                      fontWeight: "500",
                      borderRadius: "12px",
                    }}
                  >
                    {skill}
                  </Badge>
                ))
              ) : (
                <p className="text-secondary mb-0">Not mentioned</p>
              )}
            </div>
          </div>

          {/* Buttons */}
          <div className="d-flex justify-content-around mt-3">
            <motion.div whileTap={{ scale: 0.9 }}>
              <Button
                variant="outline-danger"
                onClick={() => handleSwipe("left")}
                style={{
                  width: "60px",
                  height: "60px",
                  borderRadius: "50%",
                  fontSize: "1.5rem",
                  boxShadow: "0 4px 12px rgba(244,67,54,0.3)",
                }}
              >
                <XCircleFill />
              </Button>
            </motion.div>

            <motion.div whileTap={{ scale: 0.9 }}>
              <Button
                variant="outline-success"
                onClick={() => handleSwipe("right")}
                style={{
                  width: "60px",
                  height: "60px",
                  borderRadius: "50%",
                  fontSize: "1.5rem",
                  boxShadow: "0 4px 12px rgba(76,175,80,0.3)",
                }}
              >
                <HeartFill />
              </Button>
            </motion.div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* ✅ Match Modal Popup */}
      <Modal
        show={showMatch}
        onHide={() => setShowMatch(false)}
        centered
        backdrop="static"
      >
        <Modal.Body className="text-center p-4">
          <div style={{ marginBottom: 12 }}>
            <img
              src={
                matchedWith?.profilePhoto
                  ? `http://localhost:5000${matchedWith.profilePhoto}`
                  : "/default-avatar.png"
              }
              alt={matchedWith?.name || "User"}
              className="rounded-circle"
              style={{ width: 84, height: 84, objectFit: "cover" }}
            />
          </div>
          <h5 className="fw-bold" style={{ color: "#4a148c" }}>
            🎉 It's a Match!
          </h5>
          <p className="text-muted mb-3">
            You and{" "}
            <span className="fw-semibold">
              {matchedWith?.name || "your partner"}
            </span>{" "}
            liked each other. Start chatting and learn together!
          </p>
          <div className="d-grid gap-2">
            <Button variant="primary" onClick={gotoChat}>
              Go to Chat 💬
            </Button>
            <Button
              variant="outline-secondary"
              onClick={() => setShowMatch(false)}
            >
              Keep Browsing
            </Button>
          </div>
        </Modal.Body>
      </Modal>
    </div>
  );
}

export default SkillSwap;
