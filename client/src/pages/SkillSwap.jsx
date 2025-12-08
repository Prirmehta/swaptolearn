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
  const [matchedIds, setMatchedIds] = useState([]); // ✅ all mutual match userIds

  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem("token"), []);
  const currentUserId = useMemo(() => localStorage.getItem("userId"), []);

  // Helpers to mark a match popup as seen (per pair)
  const seenKey = (partnerId) =>
    `stl_match_seen_${currentUserId}_${partnerId}`;

  const hasSeen = (partnerId) => {
    if (!partnerId) return false;
    return localStorage.getItem(seenKey(partnerId)) === "1";
  };

  const markSeen = (partnerId) => {
    if (!partnerId) return;
    localStorage.setItem(seenKey(partnerId), "1");
  };

  // ✅ Socket connection setup
  const socket = useMemo(() => {
    if (!token) return null;
    const connection = io("http://localhost:5000", {
      transports: ["websocket"],
      auth: { token },
    });
    console.log("⚙️ Socket initialized for user:", currentUserId);
    return connection;
  }, [token, currentUserId]);

  useEffect(() => {
    if (!socket) return;

    socket.on("connect", () => {
      console.log("🔌 Connected to socket server:", socket.id);
      if (currentUserId) {
        socket.emit("joinRoom", currentUserId);
        console.log("📡 Joined socket room for user:", currentUserId);
      } else {
        console.warn("⚠️ No currentUserId found while joining room");
      }
    });

    socket.on("disconnect", (reason) => {
      console.log("❌ Disconnected from socket:", reason);
    });

    // ✅ Listen for real-time match event (show popup on both browsers)
    const handleMatchCreated = (payload) => {
      console.log("🎉 [Socket Event] Match created payload:", payload);
      if (!payload?.matched) return;

      const partner = payload.partner;
      const isMine =
        payload.userId === currentUserId ||
        payload.likedUserId === currentUserId ||
        partner?.id === currentUserId;

      if (!isMine) {
        console.log("ℹ️ Match event not for this user.");
        return;
      }

      // ✅ track this partner as a mutual match (for filtering out of SkillSwap)
      if (partner?.id) {
        setMatchedIds((prev) => {
          const pid = String(partner.id);
          return prev.includes(pid) ? prev : [...prev, pid];
        });

        // ✅ immediately remove this matched profile from current profiles list
        setProfiles((prev) =>
          prev.filter(
            (p) => String(p.userId || p._id) !== String(partner.id)
          )
        );
      }

      if (partner?.id && hasSeen(partner.id)) {
        console.log(
          "🛑 Popup suppressed (already seen) for partner:",
          partner.id
        );
        return;
      }

      console.log("💚 Showing popup for user:", currentUserId);
      setMatchedWith(partner);
      setShowMatch(true);
    };

    // ✅ Listen for unmatch to re-allow profile in swipe stack
    const handleUnmatchPair = ({ userIdA, userIdB }) => {
      if (!currentUserId) return;

      const me = String(currentUserId);
      let other = null;

      if (userIdA === me) other = userIdB;
      else if (userIdB === me) other = userIdA;

      if (!other) return;

      console.log("♻️ SkillSwap received unmatch for pair:", {
        me,
        other,
      });

      // remove from matchedIds so this user can appear again in swipe list
      setMatchedIds((prev) => prev.filter((id) => id !== other));

      // clear "seen" so if they match again later, popup can show
      localStorage.removeItem(seenKey(other));
    };

    socket.on("match:created", handleMatchCreated);
    socket.on("unmatch:pair", handleUnmatchPair);

    return () => {
      console.log("🧹 Cleaning up socket listeners...");
      socket.off("match:created", handleMatchCreated);
      socket.off("unmatch:pair", handleUnmatchPair);
      socket.off("connect");
      socket.off("disconnect");
      socket.disconnect();
    };
  }, [socket, currentUserId]);

  // ✅ Fallback: Check missed matches once (don’t re-show if already seen)
  useEffect(() => {
    const checkMissedMatches = async () => {
      try {
        const { data } = await axios.get(
          "http://localhost:5000/api/match/my-matches",
          { headers: { Authorization: `Bearer ${token}` } }
        );

        const me = currentUserId ? String(currentUserId) : null;

        if (Array.isArray(data) && data.length > 0) {
          // ✅ collect *all* mutual match partner IDs for filtering in SkillSwap
          const allIds = [];
          data.forEach((m) => {
            const likerId = m.liker?._id ? String(m.liker._id) : null;
            const likedId = m.liked?._id ? String(m.liked._id) : null;

            if (me && likerId === me && likedId) allIds.push(likedId);
            else if (me && likedId === me && likerId) allIds.push(likerId);
          });

          if (allIds.length > 0) {
            setMatchedIds((prev) => {
              const merged = [...prev];
              allIds.forEach((id) => {
                if (!merged.includes(id)) merged.push(id);
              });
              return merged;
            });
          }

          // ✅ keep your old "latest match" popup logic
          const latest = data[0];
          const partner =
            latest?.liker?._id === me ? latest?.liked : latest?.liker;

          if (partner?._id && !hasSeen(partner._id) && !showMatch) {
            console.log("🕒 Showing missed match popup for:", partner._id);
            setMatchedWith({
              id: partner._id,
              name: partner.name,
              profilePhoto:
                partner.profilePhoto || "/default-avatar.png",
            });
            setShowMatch(true);
          } else {
            console.log(
              "ℹ️ No missed match to show (already seen or none)."
            );
          }
        }
      } catch (err) {
        console.error("❌ Error checking missed matches:", err);
      }
    };

    // Run once per mount
    checkMissedMatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ✅ Initial fetch of profiles
  useEffect(() => {
    const fetchProfiles = async () => {
      console.log("📥 Fetching profiles (initial)...");
      try {
        const { data } = await axios.get("http://localhost:5000/api/users", {
          headers: { Authorization: `Bearer ${token}` },
        });
        console.log("✅ Profiles fetched:", data);
        setProfiles(data);
      } catch (err) {
        console.error("❌ Error fetching profiles:", err);
      } finally {
        setLoading(false);
      }
    };
    if (token) {
      fetchProfiles();
    }
  }, [token]);

  // ✅ Polling: refresh profiles every 15 seconds (no manual refresh needed)
  useEffect(() => {
    if (!token) return;

    let isMounted = true;

    const refreshProfiles = async () => {
      try {
        const { data } = await axios.get("http://localhost:5000/api/users", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!isMounted) return;

        let list = Array.isArray(data) ? data : [];

        // filter out mutual matches so they don't appear again in swipe stack
        if (matchedIds.length > 0) {
          list = list.filter(
            (p) => !matchedIds.includes(String(p.userId || p._id))
          );
        }

        setProfiles(list);
      } catch (err) {
        console.error("❌ Error refreshing profiles:", err);
      }
    };

    const intervalId = setInterval(refreshProfiles, 15000); // 15 seconds

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [token, matchedIds]);

  // ✅ Whenever we know which IDs are mutual matches, remove them from the swipe list
  useEffect(() => {
    if (!matchedIds.length) return;

    setProfiles((prev) =>
      prev.filter((p) => {
        const pid = String(p.userId || p._id);
        return !matchedIds.includes(pid);
      })
    );
  }, [matchedIds]);

  // ✅ Handle Like / Dislike
  const handleSwipe = async (direction) => {
    const likedProfile = profiles[currentIndex];
    console.log("👉 Swipe:", direction, "on profile:", likedProfile);

    if (direction === "right") {
      try {
        const res = await axios.post(
          "http://localhost:5000/api/match/like",
          { likedProfileId: likedProfile.userId || likedProfile._id },
          { headers: { Authorization: `Bearer ${token}` } }
        );

        console.log("❤️ Like response:", res.data);

        if (res.data?.matched && res.data?.partner) {
          const partner = res.data.partner;

          // ✅ also add this new mutual match to matchedIds so this profile
          // disappears from SkillSwap
          if (partner.id) {
            setMatchedIds((prev) => {
              const pid = String(partner.id);
              return prev.includes(pid) ? prev : [...prev, pid];
            });

            // ✅ remove from local profiles immediately
            setProfiles((prev) =>
              prev.filter(
                (p) => String(p.userId || p._id) !== String(partner.id)
              )
            );
          }

          if (!hasSeen(partner.id)) {
            console.log(
              "🎯 Mutual match (from like response), showing popup"
            );
            setMatchedWith(partner);
            setShowMatch(true);
          } else {
            console.log("🛑 Already seen match with:", partner.id);
          }
        } else {
          console.log("💌 Like saved; waiting for mutual.");
        }
      } catch (err) {
        console.error("❌ Error liking user:", err);
      }
    } else {
      console.log("❎ Skipped profile:", likedProfile?.name);
    }

    setCurrentIndex((prev) => prev + 1);
  };

  // ✅ Navigate to Chat (and persist partner for Dashboard/ChatBox)
  const gotoChat = () => {
    if (matchedWith?.id) {
      markSeen(matchedWith.id);
      localStorage.setItem(
        "stl_chat_with",
        JSON.stringify({
          id: matchedWith.id,
          name: matchedWith.name,
          profilePhoto:
            matchedWith.profilePhoto || "/default-avatar.png",
        })
      );
    }

    setShowMatch(false);
    // Also pass via route state for immediate render
    navigate("/dashboard?section=chat", { state: { chatWith: matchedWith } });
  };

  // ✅ Keep browsing (don’t show this popup again)
  const keepBrowsing = () => {
    if (matchedWith?.id) {
      markSeen(matchedWith.id);
    }
    setShowMatch(false);
  };

  // ✅ Loading spinner
  if (loading) {
    return (
      <div
        className="d-flex justify-content-center align-items-center vh-100"
        style={{
          background: "linear-gradient(135deg, #e8d9ff, #d0e7ff)",
        }}
      >
        <Spinner animation="border" variant="primary" />
      </div>
    );
  }

  // ✅ When all profiles are swiped
  if (currentIndex >= profiles.length) {
    return (
      <div
        className="text-center mt-5"
        style={{
          color: "#4b3b74",
          fontFamily: "Poppins, Inter, sans-serif",
        }}
      >
        <h4>🎉 You’ve viewed all profiles!</h4>
        <p className="text-muted" style={{ color: "#8f88aa" }}>
          Check back later for more learners.
        </p>
      </div>
    );
  }

  const currentProfile = profiles[currentIndex];

  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center vh-100"
      style={{
        background: "linear-gradient(135deg, #e8d9ff, #d0e7ff)",
        fontFamily: "Poppins, Inter, sans-serif",
        overflow: "hidden",
      }}
    >
      <AnimatePresence>
        <motion.div
          key={currentProfile._id}
          initial={{ opacity: 0, y: 40, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -40, scale: 0.97 }}
          transition={{ duration: 0.3 }}
          className="p-4 shadow-lg"
          style={{
            width: "490px",
            background: "rgba(255, 255, 255, 0.85)",
            borderRadius: "24px",
            backdropFilter: "blur(18px)",
            boxShadow: "0 12px 30px rgba(75, 59, 116, 0.18)",
            border: "1px solid rgba(176, 164, 224, 0.45)",
            textAlign: "center",
            color: "#3d325e",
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
            whileHover={{ scale: 1.04 }}
            style={{
              width: "120px",
              height: "120px",
              objectFit: "cover",
              border: "4px solid rgba(123,111,177,0.7)",
              boxShadow: "0 8px 20px rgba(67, 56, 123, 0.35)",
            }}
          />

          {/* Name */}
          <h4
            className="fw-bold mb-1"
            style={{
              color: "#4b3b74",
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
              color: "#7c769a",
            }}
          >
            {currentProfile.about || "No bio provided yet."}
          </p>

          {/* Skills They Know */}
          <div
            className="p-3 rounded-4 mb-4"
            style={{
              background: "rgba(238, 231, 255, 0.8)",
              border: "1px solid rgba(176, 164, 224, 0.5)",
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
                      border: "1px solid #7c6fb1",
                      color: "#4b3b74",
                      fontWeight: "500",
                      borderRadius: "999px",
                      fontSize: "0.8rem",
                    }}
                  >
                    {skill}
                  </Badge>
                ))
              ) : (
                <p
                  className="text-secondary mb-0"
                  style={{ color: "#aaa7c5" }}
                >
                  Not mentioned
                </p>
              )}
            </div>
          </div>

          {/* Skills to Learn */}
          <div
            className="p-3 rounded-4 mb-4"
            style={{
              background: "rgba(221, 241, 255, 0.9)",
              border: "1px solid rgba(148, 200, 233, 0.6)",
            }}
          >
            <h6
              className="fw-semibold mb-2"
              style={{ color: "#1b6f8e", fontSize: "0.95rem" }}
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
                      border: "1px solid #5f8edc",
                      color: "#215175",
                      fontWeight: "500",
                      borderRadius: "999px",
                      fontSize: "0.8rem",
                    }}
                  >
                    {skill}
                  </Badge>
                ))
              ) : (
                <p
                  className="text-secondary mb-0"
                  style={{ color: "#9db0c7" }}
                >
                  Not mentioned
                </p>
              )}
            </div>
          </div>

          {/* Buttons */}
          <div className="d-flex justify-content-around mt-3">
            {/* ❌ RED cross button */}
            <motion.div whileTap={{ scale: 0.9 }}>
              <Button
                type="button"
                onClick={() => handleSwipe("left")}
                style={{
                  width: "60px",
                  height: "60px",
                  borderRadius: "50%",
                  fontSize: "1.5rem",
                  border: "none",
                  background:
                    "linear-gradient(135deg, #f97373 0%, #f94141 100%)",
                  boxShadow: "0 6px 16px rgba(249, 65, 65, 0.45)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#ffffff",
                }}
              >
                <XCircleFill />
              </Button>
            </motion.div>

            {/* ✅ GREEN like button */}
            <motion.div whileTap={{ scale: 0.9 }}>
              <Button
                type="button"
                onClick={() => handleSwipe("right")}
                style={{
                  width: "60px",
                  height: "60px",
                  borderRadius: "50%",
                  fontSize: "1.5rem",
                  border: "none",
                  background:
                    "linear-gradient(135deg, #4ade80 0%, #16a34a 100%)",
                  boxShadow: "0 6px 16px rgba(22, 163, 74, 0.45)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#ffffff",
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
        <Modal.Body
          className="text-center p-4"
          style={{
            background: "linear-gradient(135deg, #f7f2ff, #e0ebff)",
            fontFamily: "Poppins, Inter, sans-serif",
          }}
        >
          <div style={{ marginBottom: 12 }}>
            <img
              src={
                matchedWith?.profilePhoto
                  ? `http://localhost:5000${matchedWith.profilePhoto}`
                  : "/default-avatar.png"
              }
              alt={matchedWith?.name || "User"}
              className="rounded-circle"
              style={{
                width: 84,
                height: 84,
                objectFit: "cover",
                boxShadow: "0 8px 20px rgba(107,91,184,0.45)",
                border: "3px solid rgba(123,111,177,0.7)",
              }}
            />
          </div>
          <h5 className="fw-bold" style={{ color: "#4b3b74" }}>
            🎉 It's a Match!
          </h5>
          <p className="text-muted mb-3" style={{ color: "#7c769a" }}>
            You and{" "}
            <span className="fw-semibold">
              {matchedWith?.name || "your partner"}
            </span>{" "}
            liked each other. Start chatting and learn together!
          </p>
          <div className="d-grid gap-2">
            <Button
              variant="light"
              onClick={gotoChat}
              style={{
                borderRadius: "999px",
                padding: "0.45rem 1.4rem",
                border: "none",
                background:
                  "linear-gradient(135deg, #7c6fb1 0%, #5f8edc 100%)",
                color: "#fff",
                fontWeight: 600,
                boxShadow: "0 6px 16px rgba(95,142,220,0.45)",
              }}
            >
              Go to Chat 💬
            </Button>
            <Button
              variant="outline-light"
              onClick={keepBrowsing}
              style={{
                borderRadius: "999px",
                padding: "0.45rem 1.4rem",
                border: "1px solid rgba(123,111,177,0.5)",
                color: "#6b5bb8",
                backgroundColor: "rgba(255,255,255,0.9)",
                fontWeight: 500,
              }}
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
