import React, { useState, useEffect } from "react";
import ChatBox from "./ChatBox";

import { useNavigate, useLocation } from "react-router-dom";
import {
  Navbar,
  Nav,
  Container,
  Dropdown,
  OverlayTrigger,
  Tooltip,
  Modal,
  Button,
  ListGroup,
  Badge,
} from "react-bootstrap";
import {
  BiChat,
  BiHeart,
  BiVideo,
  BiUserCircle,
  BiLogOut,
} from "react-icons/bi";
import io from "socket.io-client";
import axios from "axios"; // ✅ NEW: to fetch matches
import SkillSwap from "./SkillSwap";

const socket = io("http://localhost:5000"); // ✅ connect to backend server

function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();

  const [activeSection, setActiveSection] = useState("heart");
  const [matchPopup, setMatchPopup] = useState(false);
  const [matchedUser, setMatchedUser] = useState(null);
  const [selectedChatUser, setSelectedChatUser] = useState(null);

  // ✅ chat sidebar list (all matches / conversations)
  const [chatList, setChatList] = useState([]);

  const currentUserId = localStorage.getItem("userId");

  // ✅ NEW: store current user name for greeting in profile dropdown
  const [currentUserName, setCurrentUserName] = useState("");

  // ✅ Load user name for greeting from profile
  useEffect(() => {
    const fetchName = async () => {
      try {
        if (!currentUserId) return;
        const res = await axios.get(
          `http://localhost:5000/api/profile/${currentUserId}`
        );
        if (res.data?.profile?.name) {
          setCurrentUserName(res.data.profile.name);
        }
      } catch (err) {
        console.error("❌ Error fetching user name for greeting:", err);
      }
    };
    fetchName();
  }, [currentUserId]);

  // ✅ Load chat user from localStorage when dashboard loads
  useEffect(() => {
    const savedChatUser = localStorage.getItem("chatUser");
    if (savedChatUser) {
      try {
        const parsed = JSON.parse(savedChatUser);
        setSelectedChatUser(parsed);
      } catch {
        // ignore parse errors
      }
    }
  }, []);

  // ✅ Handle section from URL
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const section = params.get("section");
    if (section) setActiveSection(section);
  }, [location.search]);

  // ✅ Handle navigation from SkillSwap (Go to Chat)
  useEffect(() => {
    // if navigated with state
    const chatWith = location.state?.chatWith;
    if (chatWith?.id) {
      const chatUser = {
        _id: chatWith.id,
        name: chatWith.name,
        profilePhoto: chatWith.profilePhoto,
      };

      setActiveSection("chat");
      setSelectedChatUser(chatUser);

      // also store as current chat user
      localStorage.setItem("chatUser", JSON.stringify(chatUser));

      // ensure sidebar has this user
      setChatList((prev) => {
        const exists = prev.some((u) => u._id === chatUser._id);
        return exists ? prev : [chatUser, ...prev];
      });

      return;
    }

    // fallback: picked from localStorage if user refreshed or opened directly
    const stored = localStorage.getItem("stl_chat_with");
    if (stored) {
      try {
        const obj = JSON.parse(stored);
        if (obj?.id) {
          const chatUser = {
            _id: obj.id,
            name: obj.name,
            profilePhoto: obj.profilePhoto,
          };

          setActiveSection("chat");
          setSelectedChatUser(chatUser);

          localStorage.setItem("chatUser", JSON.stringify(chatUser));

          setChatList((prev) => {
            const exists = prev.some((u) => u._id === chatUser._id);
            return exists ? prev : [chatUser, ...prev];
          });
        }
      } catch {
        // ignore
      }
    }
  }, [location.state]);

  // ✅ Listen for real-time match events
  useEffect(() => {
    socket.on("match:created", (data) => {
      // `data` is expected to be partner or match payload from backend
      setMatchedUser(data);
      setMatchPopup(true);

      // Also push into sidebar list if shape is compatible
      const partner = data?.partner || data; // handle both {partner:{}} or direct user
      if (partner?.id || partner?._id) {
        const id = partner.id || partner._id;
        const name = partner.name || "User";
        const profilePhoto = partner.profilePhoto || "/default-avatar.png";

        setChatList((prev) => {
          const exists = prev.some((u) => u._id === id);
          if (exists) return prev;
          return [
            {
              _id: id,
              name,
              profilePhoto,
              lastMessage: "",
            },
            ...prev,
          ];
        });
      }
    });

    return () => {
      socket.off("match:created");
    };
  }, []);

  // ✅ Load all mutual matches into chat sidebar
  useEffect(() => {
    const fetchMatchesForSidebar = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token || !currentUserId) return;

        const res = await axios.get(
          "http://localhost:5000/api/match/my-matches",
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        const data = Array.isArray(res.data) ? res.data : [];
        const formatted = data.map((m) => {
          // backend populates liker & liked with at least name/email
          const liker = m.liker || {};
          const liked = m.liked || {};
          const myId = String(currentUserId);

          const other = String(liker._id) === myId ? liked : liker;

          return {
            _id: other?._id,
            name: other?.name || "User",
            profilePhoto: other?.profilePhoto || "/default-avatar.png",
            lastMessage: "",
          };
        });

        // Remove duplicates by _id
        const uniqueMap = new Map();
        formatted.forEach((u) => {
          if (u._id && !uniqueMap.has(u._id)) {
            uniqueMap.set(u._id, u);
          }
        });

        const uniqueList = Array.from(uniqueMap.values());

        setChatList((prev) => {
          // merge previous ones (like from SkillSwap navigation) with fetched
          const merged = [...prev];
          uniqueList.forEach((u) => {
            if (!merged.some((p) => p._id === u._id)) {
              merged.push(u);
            }
          });
          return merged;
        });
      } catch (err) {
        console.error("❌ Error fetching matches for sidebar:", err);
      }
    };

    fetchMatchesForSidebar();
  }, [currentUserId]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/auth");
  };

  const handleProfileEdit = () => {
    navigate("/profile");
  };

  const handleGoToChat = () => {
    if (matchedUser) {
      const partner = matchedUser.partner || matchedUser;
      const chatUser = {
        _id: partner.id || partner._id,
        name: partner.name,
        profilePhoto: partner.profilePhoto || "/default-avatar.png",
      };

      localStorage.setItem("chatUser", JSON.stringify(chatUser)); // ✅ save matched user

      // ensure sidebar has this user at top
      setChatList((prev) => {
        const filtered = prev.filter((u) => u._id !== chatUser._id);
        return [chatUser, ...filtered];
      });

      setSelectedChatUser(chatUser);
    }

    setMatchPopup(false);
    setActiveSection("chat");
    navigate("/dashboard?section=chat");
  };

  // ✅ click on sidebar chat item
  const handleSelectChatUser = (user) => {
    setSelectedChatUser(user);
    localStorage.setItem("chatUser", JSON.stringify(user));
    setActiveSection("chat");
    navigate("/dashboard?section=chat");
  };

  // ✅ update last message text in sidebar when chat gets a new message
  const handleLastMessageUpdate = (partnerId, text) => {
    if (!partnerId) return;

    setChatList((prev) => {
      // update lastMessage for that user
      const updated = prev.map((u) =>
        u._id === partnerId ? { ...u, lastMessage: text } : u
      );

      // move that user to top like WhatsApp
      const found = updated.find((u) => u._id === partnerId);
      if (!found) return updated;

      return [found, ...updated.filter((u) => u._id !== partnerId)];
    });
  };

  return (
    <div
      style={{
        height: "100vh",
        background: "linear-gradient(135deg, #e8d9ff, #d0e7ff)",
        overflow: "hidden", // ✅ no scroll
        fontFamily: "Poppins, Inter, sans-serif",
      }}
    >
      {/* ✅ Blended, fixed Navigation Bar */}
      <Navbar
        expand="lg"
        fixed="top"
        className="shadow-sm"
        style={{
          background: "rgba(255, 255, 255, 0.78)",
          backdropFilter: "blur(14px)",
          borderBottom: "1px solid rgba(176, 164, 224, 0.45)",
          transition: "0.3s ease",
        }}
      >
        <Container>
          <Navbar.Brand
            onClick={() => {
              setActiveSection("heart");
              navigate("/dashboard?section=heart");
            }}
            style={{
              fontWeight: "700",
              color: "#4b3b74",
              cursor: "pointer",
              fontSize: "1.4rem",
              letterSpacing: "0.5px",
              transition: "color 0.2s ease, transform 0.2s ease",
            }}
            onMouseEnter={(e) => {
              e.target.style.color = "#6b5bb8";
              e.target.style.transform = "translateY(-1px)";
            }}
            onMouseLeave={(e) => {
              e.target.style.color = "#4b3b74";
              e.target.style.transform = "translateY(0)";
            }}
          >
            Swap
            <span style={{ color: "#6b5bb8" }}>ToLearn</span>
          </Navbar.Brand>

          <Nav className="ms-auto d-flex align-items-center">
            {/* ❤️ Skill Swap */}
            <OverlayTrigger
              placement="bottom"
              overlay={<Tooltip id="tooltip-swap">Skill Swap</Tooltip>}
            >
              <Nav.Link
                onClick={() => {
                  setActiveSection("heart");
                  navigate("/dashboard?section=heart");
                }}
                style={{ transition: "transform 0.2s ease" }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.transform = "scale(1.15)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.transform = "scale(1)")
                }
              >
                <BiHeart
                  size={26}
                  color={
                    activeSection === "heart" ? "#e5739f" : "#a3a0bf"
                  }
                />
              </Nav.Link>
            </OverlayTrigger>

            {/* 💬 Chat Section */}
            <OverlayTrigger
              placement="bottom"
              overlay={<Tooltip id="tooltip-chat">Open Chat</Tooltip>}
            >
              <Nav.Link
                onClick={() => {
                  setActiveSection("chat");
                  navigate("/dashboard?section=chat");
                }}
                style={{ transition: "transform 0.2s ease" }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.transform = "scale(1.15)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.transform = "scale(1)")
                }
              >
                <BiChat
                  size={26}
                  color={
                    activeSection === "chat" ? "#5f8edc" : "#a3a0bf"
                  }
                />
              </Nav.Link>
            </OverlayTrigger>

            {/* 🎥 Video Section */}
            <OverlayTrigger
              placement="bottom"
              overlay={<Tooltip id="tooltip-video">Start Video Call</Tooltip>}
            >
              <Nav.Link
                onClick={() => {
                  setActiveSection("video");
                  navigate("/dashboard?section=video");
                }}
                style={{ transition: "transform 0.2s ease" }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.transform = "scale(1.15)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.transform = "scale(1)")
                }
              >
                <BiVideo
                  size={26}
                  color={
                    activeSection === "video" ? "#7cbf9e" : "#a3a0bf"
                  }
                />
              </Nav.Link>
            </OverlayTrigger>

            {/* 👤 Profile Dropdown */}
            <OverlayTrigger
              placement="bottom"
              overlay={<Tooltip id="tooltip-profile">Profile Options</Tooltip>}
            >
              <Dropdown align="end">
                <Dropdown.Toggle
                  as="div"
                  style={{
                    cursor: "pointer",
                    marginLeft: "12px",
                    transition: "transform 0.2s ease",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.transform = "scale(1.12)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.transform = "scale(1)")
                  }
                >
                  <BiUserCircle size={30} color="#4b3b74" />
                </Dropdown.Toggle>

                <Dropdown.Menu
                  className="shadow-sm border-0 rounded-3"
                  style={{
                    fontFamily: "Poppins, sans-serif",
                    fontSize: "0.9rem",
                    minWidth: "190px",
                  }}
                >
                  {/* ✅ Greeting with logged-in user's name */}
                  <Dropdown.ItemText
                    style={{
                      fontWeight: 600,
                      color: "#4b3b74",
                      paddingBottom: "0.4rem",
                    }}
                  >
                    Hi, {currentUserName || "Learner"}
                  </Dropdown.ItemText>

                  <Dropdown.Divider />

                  <Dropdown.Item onClick={handleProfileEdit}>
                    Edit Profile
                  </Dropdown.Item>

                  <Dropdown.Divider />

                  {/* ✅ Logout with red hover */}
                  <Dropdown.Item
                    onClick={handleLogout}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      color: "#6b5bb8",
                      fontWeight: 500,
                      transition:
                        "background-color 0.15s ease, color 0.15s ease, transform 0.15s ease",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = "#e53935";
                      e.currentTarget.style.color = "#ffffff";
                      e.currentTarget.style.transform = "translateY(-1px)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = "transparent";
                      e.currentTarget.style.color = "#6b5bb8";
                      e.currentTarget.style.transform = "translateY(0)";
                    }}
                  >
                    <BiLogOut className="me-1" />
                    Logout
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            </OverlayTrigger>
          </Nav>
        </Container>
      </Navbar>

      {/* ✅ Dashboard Content Area */}
      <div
        style={{
          marginTop: "35px",
          textAlign: "center",
          color: "#333",
          overflow: "hidden",
          height: "calc(100vh - 35px)",
        }}
      >
        {activeSection === "heart" && (
          <SkillSwap socket={socket} onMatch={setMatchedUser} />
        )}

        {/* 🔹 WhatsApp-style Chat Area */}
        {activeSection === "chat" && (
          <div
            style={{
              display: "flex",
              height: "100%",
              fontFamily: "Inter, sans-serif",
            }}
          >
            {/* LEFT: chat/matches list */}
            <div
              style={{
                width: "28%",
                minWidth: "260px",
                borderRight: "1px solid rgba(112, 100, 170, 0.18)",
                background:
                  "linear-gradient(180deg, rgba(255,255,255,0.9), rgba(246,244,255,0.9))",
                paddingTop: "64px",
                paddingBottom: "16px",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  padding: "0 16px 12px 16px",
                  position: "sticky",
                  top: 0,
                  background: "rgba(255,255,255,0.96)",
                  zIndex: 1,
                  borderBottom: "1px solid rgba(164, 151, 215, 0.25)",
                }}
              >
                <h5
                  style={{
                    margin: 0,
                    fontWeight: 600,
                    color: "#4b3b74",
                    textAlign: "left",
                  }}
                >
                  Chats
                </h5>
                <small
                  className="text-muted"
                  style={{ float: "left", fontSize: "0.8rem" }}
                >
                  Your matches & conversations
                </small>
              </div>

              <ListGroup variant="flush" style={{ marginTop: "8px" }}>
                {chatList.length === 0 && (
                  <div
                    style={{
                      padding: "24px 12px",
                      color: "#8f88aa",
                      fontSize: "0.9rem",
                    }}
                  >
                    No matches yet. Start swiping in Skill Swap ❤️
                  </div>
                )}

                {chatList.map((user) => (
                  <ListGroup.Item
                    key={user._id}
                    action
                    onClick={() => handleSelectChatUser(user)}
                    style={{
                      border: "none",
                      borderBottom: "1px solid rgba(0,0,0,0.03)",
                      display: "flex",
                      alignItems: "center",
                      padding: "10px 14px",
                      cursor: "pointer",
                      backgroundColor:
                        selectedChatUser && selectedChatUser._id === user._id
                          ? "rgba(123, 111, 177, 0.09)"
                          : "transparent",
                      transition:
                        "background-color 0.15s ease, transform 0.12s ease",
                    }}
                    onMouseEnter={(e) => {
                      if (
                        !(
                          selectedChatUser &&
                          selectedChatUser._id === user._id
                        )
                      ) {
                        e.currentTarget.style.backgroundColor =
                          "rgba(188, 178, 232, 0.18)";
                      }
                      e.currentTarget.style.transform = "translateY(-1px)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor =
                        selectedChatUser &&
                        selectedChatUser._id === user._id
                          ? "rgba(123, 111, 177, 0.09)"
                          : "transparent";
                      e.currentTarget.style.transform = "translateY(0)";
                    }}
                  >
                    <img
                      src={
                        user.profilePhoto
                          ? `http://localhost:5000${user.profilePhoto}`
                          : "/default-avatar.png"
                      }
                      alt={user.name}
                      style={{
                        width: "38px",
                        height: "38px",
                        borderRadius: "50%",
                        objectFit: "cover",
                        marginRight: "10px",
                        boxShadow:
                          "0 3px 8px rgba(100, 89, 157, 0.25)",
                      }}
                    />
                    <div style={{ textAlign: "left", flex: 1 }}>
                      <div
                        style={{
                          fontSize: "0.95rem",
                          fontWeight: 600,
                          color: "#3d325e",
                        }}
                      >
                        {user.name}
                      </div>
                      <div
                        style={{
                          fontSize: "0.78rem",
                          color: "#8f88aa",
                          maxWidth: "160px",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {user.lastMessage || "Start a conversation"}
                      </div>
                    </div>
                  </ListGroup.Item>
                ))}
              </ListGroup>
            </div>

            {/* RIGHT: chat content */}
            <div style={{ flex: 1, minWidth: 0 }}>
              {selectedChatUser ? (
                <ChatBox
                  currentUserId={localStorage.getItem("userId")}
                  selectedUser={selectedChatUser}
                  onNewLastMessage={handleLastMessageUpdate}
                />
              ) : (
                <div
                  style={{
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#4b3b74",
                    flexDirection: "column",
                    background:
                      "radial-gradient(circle at top, rgba(255,255,255,0.7), rgba(224,216,255,0.7))",
                  }}
                >
                  <h4 style={{ marginBottom: "0.3rem" }}>
                    💬 Select a chat to start messaging
                  </h4>
                  <p
                    className="text-muted"
                    style={{ fontSize: "0.9rem", color: "#8f88aa" }}
                  >
                    Your matches will appear on the left.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeSection === "video" && (
          <div
            style={{
              paddingTop: "120px",
              fontFamily: "Inter, sans-serif",
              color: "#3d6a52",
            }}
          >
            <h3>🎥 Video Call Section</h3>
            <p className="text-muted" style={{ color: "#7d8b86" }}>
              Start a video call or invite your matches to join.
            </p>
          </div>
        )}
      </div>

      {/* ✅ Match Popup */}
      <Modal
        show={matchPopup}
        onHide={() => setMatchPopup(false)}
        centered
        backdrop="static"
        keyboard={false}
      >
        <Modal.Body
          className="text-center p-4"
          style={{
            fontFamily: "Poppins, Inter, sans-serif",
            background: "linear-gradient(135deg, #f7f2ff, #e0ebff)",
          }}
        >
          <h4
            className="fw-bold mb-3"
            style={{ color: "#4b3b74" }}
          >
            🎉 It's a Match!
          </h4>
          <p
            className="text-muted mb-3"
            style={{ color: "#7c769a" }}
          >
            You and{" "}
            {matchedUser?.name ||
              matchedUser?.partner?.name ||
              "someone"}{" "}
            like each other!
          </p>
          {(matchedUser?.profilePhoto ||
            matchedUser?.partner?.profilePhoto) && (
            <img
              src={
                matchedUser?.profilePhoto
                  ? `http://localhost:5000${matchedUser.profilePhoto}`
                  : matchedUser?.partner?.profilePhoto
                  ? `http://localhost:5000${matchedUser.partner.profilePhoto}`
                  : "/default-avatar.png"
              }
              alt={
                matchedUser?.name ||
                matchedUser?.partner?.name ||
                "match"
              }
              style={{
                width: "90px",
                height: "90px",
                borderRadius: "50%",
                objectFit: "cover",
                marginBottom: "10px",
                boxShadow: "0 8px 20px rgba(107,91,184,0.45)",
                border: "3px solid rgba(123,111,177,0.7)",
              }}
            />
          )}
          <div className="d-flex justify-content-center gap-3 mt-3">
            <Button
              variant="light"
              onClick={handleGoToChat}
              style={{
                borderRadius: "999px",
                padding: "0.4rem 1.4rem",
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
              onClick={() => setMatchPopup(false)}
              style={{
                borderRadius: "999px",
                padding: "0.4rem 1.4rem",
                border: "1px solid rgba(123,111,177,0.5)",
                color: "#6b5bb8",
                backgroundColor: "rgba(255,255,255,0.85)",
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

export default Dashboard;
