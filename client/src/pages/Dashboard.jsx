import React, { useState, useEffect, useRef } from "react";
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
} from "react-bootstrap";
import { BiChat, BiHeart, BiVideo, BiUserCircle, BiLogOut } from "react-icons/bi";
import { FiX, FiTrash2 } from "react-icons/fi";
import io from "socket.io-client";
import axios from "axios";
import SkillSwap from "./SkillSwap";

const socket = io("http://localhost:5000");

function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();

  const [activeSection, setActiveSection] = useState("heart");
  const [matchPopup, setMatchPopup] = useState(false);
  const [matchedUser, setMatchedUser] = useState(null);

  const [selectedChatUser, setSelectedChatUser] = useState(null);
  const [chatList, setChatList] = useState([]);

  const currentUserId = localStorage.getItem("userId");
  const [currentUserName, setCurrentUserName] = useState("");

  const [profilePreviewUser, setProfilePreviewUser] = useState(null);
  const [profilePreviewLoading, setProfilePreviewLoading] = useState(false);

  const [unmatchTarget, setUnmatchTarget] = useState(null);
  const [clearTarget, setClearTarget] = useState(null);

  const [hasNewMessages, setHasNewMessages] = useState(false);
  const [toastNotification, setToastNotification] = useState(null);

  // store chatList safely for toast
  const chatListRef = useRef(chatList);
  useEffect(() => {
    chatListRef.current = chatList;
  }, [chatList]);

  useEffect(() => {
    if (currentUserId) {
      socket.emit("joinRoom", currentUserId);
    }
  }, [currentUserId]);

  // Fetch current user's name
  useEffect(() => {
    const fetchName = async () => {
      try {
        if (!currentUserId) return;
        const res = await axios.get(
          `http://localhost:5000/api/profile/${currentUserId}`
        );
        setCurrentUserName(res.data?.profile?.name || "");
      } catch (e) {
        // ignore
      }
    };
    fetchName();
  }, [currentUserId]);

  // Restore chat user only if user explicitly opened chat (section=chat)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("section") === "chat") {
      const saved = localStorage.getItem("chatUser");
      if (saved) {
        try {
          setSelectedChatUser(JSON.parse(saved));
        } catch {}
      }
    }
  }, [location.search]);

  // Sync "section" parameter with active section
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("section")) {
      setActiveSection(params.get("section"));
    }
  }, [location.search]);

  // Listen for match created
  useEffect(() => {
    const handleMatch = (data) => {
      setMatchedUser(data);
      setMatchPopup(true);

      const p = data.partner ?? data;
      if (!p) return;

      const id = p.id || p._id;

      setChatList((prev) => {
        if (prev.some((u) => u._id === id)) return prev;
        return [
          {
            _id: id,
            name: p.name,
            email: p.email || "",
            profilePhoto: p.profilePhoto || "/default-avatar.png",
            lastMessage: "",
            unreadCount: 0,
          },
          ...prev,
        ];
      });
    };

    socket.on("match:created", handleMatch);
    return () => socket.off("match:created", handleMatch);
  }, []);

  // Listen for unmatch event
  useEffect(() => {
    const handleRemoved = ({ partnerId }) => {
      if (!currentUserId) return;

      setChatList((prev) =>
        prev.filter((u) => String(u._id) !== String(partnerId))
      );

      if (selectedChatUser && String(selectedChatUser._id) === String(partnerId)) {
        setSelectedChatUser(null);
        localStorage.removeItem("chatUser");
      }
    };

    socket.on("match:removed", handleRemoved);
    return () => socket.off("match:removed", handleRemoved);
  }, [currentUserId, selectedChatUser]);

  // Real-time new messages
  useEffect(() => {
    const handleReceive = (msg) => {
      if (!msg || msg.receiverId !== currentUserId) return;

      const partnerId = msg.senderId;
      const text = msg.message;

      const isActive =
        activeSection === "chat" &&
        selectedChatUser &&
        selectedChatUser._id === partnerId;

      // Update chat list preview + unread counter
      setChatList((prev) => {
        const list = [...prev];
        const idx = list.findIndex((u) => u._id === partnerId);

        if (idx === -1) {
          list.unshift({
            _id: partnerId,
            name: "User",
            email: "",
            profilePhoto: "/default-avatar.png",
            lastMessage: text,
            unreadCount: isActive ? 0 : 1,
          });
        } else {
          const u = list[idx];
          const unread = isActive ? 0 : (u.unreadCount || 0) + 1;
          const updated = { ...u, lastMessage: text, unreadCount: unread };
          list.splice(idx, 1);
          list.unshift(updated);
        }
        return list;
      });

      // Show toast if chat not open
      if (!isActive) {
        setHasNewMessages(true);

        const fromUser =
          chatListRef.current.find((u) => u._id === partnerId)?.name ||
          "New message";

        setToastNotification({ name: fromUser, text });
        setTimeout(() => setToastNotification(null), 2500);
      }
    };

    socket.on("receiveMessage", handleReceive);
    return () => socket.off("receiveMessage", handleReceive);
  }, [activeSection, selectedChatUser, currentUserId]);

  // Load all matches into sidebar on start
  useEffect(() => {
    const fetchMatches = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token || !currentUserId) return;

        const res = await axios.get(
          "http://localhost:5000/api/match/my-matches",
          { headers: { Authorization: `Bearer ${token}` } }
        );

        const arr = Array.isArray(res.data) ? res.data : [];
        const mapped = arr.map((m) => {
          const myId = String(currentUserId);
          const other = String(m.liker?._id) === myId ? m.liked : m.liker;

          return {
            _id: other?._id,
            name: other?.name,
            email: other?.email || "",
            profilePhoto: other?.profilePhoto || "/default-avatar.png",
            lastMessage: "",
            unreadCount: 0,
          };
        });

        const unique = [];
        const seen = new Set();
        for (const u of mapped) {
          if (u._id && !seen.has(u._id)) {
            seen.add(u._id);
            unique.push(u);
          }
        }
        setChatList(unique);
      } catch (e) {
        // ignore
      }
    };
    fetchMatches();
  }, [currentUserId]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/auth");
  };

  const handleProfileEdit = () => navigate("/profile");

  // ---------- UPDATED: fetch full profile before setting selectedChatUser ----------
  const handleSelectChatUser = async (user) => {
    // fetch full profile from backend to ensure about/skills fields exist
    let full = user;
    try {
      const res = await axios.get(`http://localhost:5000/api/profile/${user._id}`);
      const profile = res.data?.profile || {};
      full = {
        ...user,
        about: profile.about || "",
        skillsHave: profile.skillsHave || [],
        skillsWant: profile.skillsWant || [],
        // keep profilePhoto/email from either source
        profilePhoto: profile.profilePhoto || user.profilePhoto || "/default-avatar.png",
        email: profile.email || user.email || "",
      };
    } catch (e) {
      // fallback: use user as-is
      full = user;
    }

    setSelectedChatUser(full);
    localStorage.setItem("chatUser", JSON.stringify(full));
    setChatList((prev) =>
      prev.map((u) => (u._id === user._id ? { ...u, unreadCount: 0 } : u))
    );

    setHasNewMessages(false);
    setActiveSection("chat");
    navigate("/dashboard?section=chat");
  };

    // ---------- go to chat from match popup ----------
  const handleGoToChat = () => {
    if (matchedUser) {
      const partner = matchedUser.partner ?? matchedUser;
      const chatUser = {
        _id: partner.id || partner._id,
        name: partner.name,
        email: partner.email || "",
        profilePhoto: partner.profilePhoto || "/default-avatar.png",
      };

      setSelectedChatUser(chatUser);
      localStorage.setItem("chatUser", JSON.stringify(chatUser));

      setChatList((prev) => {
        const filtered = prev.filter((u) => u._id !== chatUser._id);
        return [
          { ...chatUser, lastMessage: "", unreadCount: 0 },
          ...filtered,
        ];
      });
    }

    setMatchPopup(false);
    setHasNewMessages(false);
    setActiveSection("chat");
    navigate("/dashboard?section=chat");
  };

  const handleClearChat = async () => {
    if (!clearTarget || !currentUserId) return;

    try {
      await axios.delete(
        `http://localhost:5000/api/chat/${currentUserId}/${clearTarget._id}`
      );

      setChatList((prev) =>
        prev.map((u) =>
          u._id === clearTarget._id ? { ...u, lastMessage: "", unreadCount: 0 } : u
        )
      );

      if (selectedChatUser?._id === clearTarget._id) {
        setSelectedChatUser(null);
        localStorage.removeItem("chatUser");
      }
    } catch (e) {
      // ignore
    }
    setClearTarget(null);
  };

  const handleUnmatch = async () => {
    if (!unmatchTarget) return;

    try {
      const token = localStorage.getItem("token");

      await axios.post(
        "http://localhost:5000/api/match/unmatch",
        { partnerId: unmatchTarget._id },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setChatList((prev) =>
        prev.filter((u) => u._id !== unmatchTarget._id)
      );

      if (selectedChatUser?._id === unmatchTarget._id) {
        setSelectedChatUser(null);
        localStorage.removeItem("chatUser");
      }
    } catch (e) {
      // ignore
    }

    setUnmatchTarget(null);
  };

  // ---------- onShowProfile: ensure full profile before showing modal ----------
  const handleShowProfile = async (partial) => {
    if (!partial || !partial._id) return;
    setProfilePreviewLoading(true);

    // if partial already has about/skills, show directly
    if (
      (partial.about !== undefined && partial.skillsHave !== undefined) ||
      (partial.skillsWant !== undefined)
    ) {
      setProfilePreviewUser(partial);
      setProfilePreviewLoading(false);
      return;
    }

    // otherwise fetch full profile
    try {
      const res = await axios.get(`http://localhost:5000/api/profile/${partial._id}`);
      const profile = res.data?.profile || {};
      const full = {
        _id: partial._id,
        name: profile.name || partial.name || "",
        email: profile.email || partial.email || "",
        profilePhoto: profile.profilePhoto || partial.profilePhoto || "/default-avatar.png",
        about: profile.about || "",
        skillsHave: profile.skillsHave || [],
        skillsWant: profile.skillsWant || [],
      };
      setProfilePreviewUser(full);
    } catch (e) {
      // fallback to partial
      setProfilePreviewUser(partial);
    } finally {
      setProfilePreviewLoading(false);
    }
  };

  return (
    <div
      style={{
        height: "100vh",
        background: "linear-gradient(135deg,#e8d9ff,#d0e7ff)",
        overflow: "hidden",
        fontFamily: "Poppins,Inter,sans-serif",
      }}
    >
      {/* NAVBAR */}
      <Navbar
        expand="lg"
        fixed="top"
        className="shadow-sm"
        style={{
          background: "rgba(255,255,255,0.78)",
          backdropFilter: "blur(14px)",
          borderBottom: "1px solid rgba(176,164,224,0.45)",
        }}
      >
        <Container>
          <Navbar.Brand
            onClick={() => {
              setActiveSection("heart");
              navigate("/dashboard?section=heart");
            }}
            style={{
              fontWeight: 700,
              color: "#4b3b74",
              cursor: "pointer",
              fontSize: "1.4rem",
            }}
          >
            Swap<span style={{ color: "#6b5bb8" }}>ToLearn</span>
          </Navbar.Brand>

          <Nav className="ms-auto d-flex align-items-center">
            {/* Heart */}
            <OverlayTrigger placement="bottom" overlay={<Tooltip>Skill Swap</Tooltip>}>
              <Nav.Link
                onClick={() => {
                  setActiveSection("heart");
                  navigate("/dashboard?section=heart");
                }}
              >
                <BiHeart size={25} color={activeSection === "heart" ? "#e5739f" : "#a3a0bf"} />
              </Nav.Link>
            </OverlayTrigger>

            {/* Chat */}
            <OverlayTrigger placement="bottom" overlay={<Tooltip>Open Chat</Tooltip>}>
              <Nav.Link
                onClick={() => {
                  setActiveSection("chat");
                  setHasNewMessages(false);
                  navigate("/dashboard?section=chat");
                }}
                style={{ position: "relative" }}
              >
                <BiChat size={25} color={activeSection === "chat" ? "#5f8edc" : "#a3a0bf"} />
                {hasNewMessages && (
                  <span
                    style={{
                      position: "absolute",
                      top: 4,
                      right: 2,
                      width: 9,
                      height: 9,
                      borderRadius: "50%",
                      backgroundColor: "#e53935",
                    }}
                  />
                )}
              </Nav.Link>
            </OverlayTrigger>

            {/* Video */}
            <OverlayTrigger placement="bottom" overlay={<Tooltip>Video Call</Tooltip>}>
              <Nav.Link
                onClick={() => {
                  setActiveSection("video");
                  navigate("/dashboard?section=video");
                }}
              >
                <BiVideo size={25} color={activeSection === "video" ? "#7cbf9e" : "#a3a0bf"} />
              </Nav.Link>
            </OverlayTrigger>

            {/* Profile */}
            <Dropdown align="end">
              <Dropdown.Toggle as="div" style={{ cursor: "pointer", marginLeft: 12 }}>
                <BiUserCircle size={28} color="#4b3b74" />
              </Dropdown.Toggle>

              <Dropdown.Menu>
                <Dropdown.ItemText>Signed in as</Dropdown.ItemText>
                <Dropdown.ItemText>
                  <strong>{currentUserName || "Learner"}</strong>
                </Dropdown.ItemText>

                <Dropdown.Divider />

                <Dropdown.Item onClick={handleProfileEdit}>View / Edit profile</Dropdown.Item>

                <Dropdown.Divider />

                <Dropdown.Item onClick={handleLogout} style={{ color: "red" }}>
                  <BiLogOut /> Logout
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>
          </Nav>
        </Container>
      </Navbar>

      {/* CONTENT */}
      <div
        style={{
          marginTop: "35px",
          height: "calc(100vh - 35px)",
          overflow: "hidden",
        }}
      >
        {activeSection === "heart" && <SkillSwap socket={socket} onMatch={setMatchedUser} />}

        {activeSection === "chat" && (
          <div style={{ display: "flex", height: "100%" }}>
            {/* LEFT SIDEBAR */}
            <div
              style={{
                width: "28%",
                minWidth: "260px",
                borderRight: "1px solid rgba(112,100,170,0.18)",
                background: "rgba(255,255,255,0.9)",
                paddingTop: "64px",
                overflowY: "auto",
              }}
            >
              <h5 style={{ paddingLeft: 16, color: "#4b3b74" }}>Chats</h5>

              <ListGroup variant="flush" style={{ marginTop: "10px" }}>
                {chatList.length === 0 && (
                  <div style={{ padding: 20, color: "#8f88aa" }}>
                    No matches yet. Start swiping ❤️
                  </div>
                )}

                {chatList.map((user) => (
                  <ListGroup.Item
                    key={user._id}
                    action
                    onClick={() => handleSelectChatUser(user)}
                    style={{
                      border: "none",
                      display: "flex",
                      padding: "10px 10px",
                      cursor: "pointer",
                      marginBottom: "8px",
                      borderRadius: "12px",
                      background:
                        selectedChatUser && selectedChatUser._id === user._id
                          ? "rgba(123,111,177,0.1)"
                          : "rgba(255,255,255,0.9)",
                      boxShadow: "0 2px 6px rgba(148,138,211,0.1)",
                    }}
                  >
                    <img
                      src={
                        user.profilePhoto
                          ? `http://localhost:5000${user.profilePhoto}`
                          : "/default-avatar.png"
                      }
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: "50%",
                        objectFit: "cover",
                        marginRight: 10,
                      }}
                    />

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>
                        {user.name}
                      </div>

                      <div
                        style={{
                          fontSize: "0.8rem",
                          color: user.unreadCount ? "#3d325e" : "#8f88aa",
                          fontWeight: user.unreadCount ? 600 : 400,
                        }}
                      >
                        {user.unreadCount
                          ? `${user.unreadCount} new messages`
                          : user.lastMessage || "Start a conversation"}
                      </div>
                    </div>

                    {/* ACTIONS */}
                    <div style={{ display: "flex", gap: 6 }}>
                      {/* Unmatch */}
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setUnmatchTarget(user);
                        }}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: "50%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: "rgba(220,220,235,0.9)",
                          cursor: "pointer",
                        }}
                      >
                        <FiX size={14} />
                      </span>

                      {/* Clear */}
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setClearTarget(user);
                        }}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: "50%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: "rgba(220,220,235,0.9)",
                          cursor: "pointer",
                        }}
                      >
                        <FiTrash2 size={14} />
                      </span>
                    </div>
                  </ListGroup.Item>
                ))}
              </ListGroup>
            </div>

            {/* RIGHT CHAT AREA */}
            <div style={{ flex: 1, minWidth: 0 }}>
              {selectedChatUser ? (
                <ChatBox
                  currentUserId={currentUserId}
                  selectedUser={selectedChatUser}
                  onShowProfile={(u) => handleShowProfile(u)}
                  onNewLastMessage={(partnerId, text) => {
                    setChatList((prev) =>
                      prev.map((u) =>
                        u._id === partnerId ? { ...u, lastMessage: text } : u
                      )
                    );
                  }}
                />
              ) : (
                <div
                  style={{
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexDirection: "column",
                    color: "#4b3b74",
                  }}
                >
                  <h4>💬 Select a chat to start messaging</h4>
                  <p className="text-muted" style={{ fontSize: "0.9rem" }}>
                    Your matches appear on the left.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIDEO SECTION */}
        {activeSection === "video" && (
          <div
            style={{
              paddingTop: "120px",
              textAlign: "center",
              fontFamily: "Inter, sans-serif",
            }}
          >
            <h3>🎥 Video Call Section</h3>
            <p className="text-muted">Start a call or invite your match!</p>
          </div>
        )}
      </div>

      {/* MATCH POPUP */}
      <Modal show={matchPopup} onHide={() => setMatchPopup(false)} centered>
        <Modal.Body
          className="text-center p-4"
          style={{
            background: "linear-gradient(135deg,#f7f2ff,#e0ebff)",
            fontFamily: "Poppins",
          }}
        >
          <h4 className="fw-bold">🎉 It's a Match!</h4>
          <p className="text-muted">
            You and {matchedUser?.partner?.name || matchedUser?.name} like each other!
          </p>

          <img
            src={
              matchedUser?.partner?.profilePhoto
                ? `http://localhost:5000${matchedUser.partner.profilePhoto}`
                : "/default-avatar.png"
            }
            style={{
              width: 90,
              height: 90,
              borderRadius: "50%",
              objectFit: "cover",
              marginBottom: 10,
            }}
          />

          <div className="d-flex justify-content-center gap-3 mt-3">
            <Button
              onClick={handleGoToChat}
              style={{
                borderRadius: "999px",
                padding: "0.4rem 1.4rem",
                background: "linear-gradient(135deg,#7c6fb1,#5f8edc)",
                color: "#fff",
                border: "none",
              }}
            >
              Go to Chat 💬
            </Button>

            <Button
              variant="outline-secondary"
              onClick={() => setMatchPopup(false)}
              style={{ borderRadius: "999px" }}
            >
              Keep Browsing
            </Button>
          </div>
        </Modal.Body>
      </Modal>

      {/* PROFILE PREVIEW MODAL */}
      <Modal show={!!profilePreviewUser} onHide={() => setProfilePreviewUser(null)} centered>
        <Modal.Body className="text-center p-4">
          {profilePreviewLoading ? (
            <div>Loading profile...</div>
          ) : (
            <>
              <img
                src={
                  profilePreviewUser?.profilePhoto
                    ? `http://localhost:5000${profilePreviewUser.profilePhoto}`
                    : "/default-avatar.png"
                }
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: "50%",
                  objectFit: "cover",
                  marginBottom: 12,
                }}
              />

              <h5 className="fw-bold">{profilePreviewUser?.name}</h5>
              <p className="text-muted">{profilePreviewUser?.email}</p>

              <p>{profilePreviewUser?.about}</p>

              {/* Skills */}
              {profilePreviewUser?.skillsHave?.length > 0 && (
                <div>
                  <h6>Skills they know</h6>
                  {profilePreviewUser.skillsHave.map((s, i) => (
                    <span
                      key={i}
                      style={{
                        background: "#eeeaff",
                        padding: "4px 10px",
                        margin: "4px",
                        borderRadius: "12px",
                        display: "inline-block",
                      }}
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}

              {profilePreviewUser?.skillsWant?.length > 0 && (
                <div className="mt-3">
                  <h6>Wants to learn</h6>
                  {profilePreviewUser.skillsWant.map((s, i) => (
                    <span
                      key={i}
                      style={{
                        background: "#dff3ff",
                        padding: "4px 10px",
                        margin: "4px",
                        borderRadius: "12px",
                        display: "inline-block",
                      }}
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}

              <Button
                className="mt-3"
                variant="outline-secondary"
                onClick={() => setProfilePreviewUser(null)}
                style={{ borderRadius: "999px" }}
              >
                Close
              </Button>
            </>
          )}
        </Modal.Body>
      </Modal>

      {/* NEW MESSAGE TOAST */}
      {toastNotification && (
        <div
          style={{
            position: "fixed",
            bottom: 20,
            right: 20,
            background: "linear-gradient(135deg,#7c6fb1,#5f8edc)",
            color: "#fff",
            padding: "12px 18px",
            borderRadius: "14px",
            boxShadow: "0 6px 16px rgba(0,0,0,0.2)",
            zIndex: 9999,
            maxWidth: 260,
          }}
        >
          <b>New message from {toastNotification.name}</b>
          <div
            style={{
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {toastNotification.text}
          </div>
        </div>
      )}

      {/* UNMATCH CONFIRM */}
      <Modal show={!!unmatchTarget} onHide={() => setUnmatchTarget(null)} centered>
        <Modal.Body className="text-center p-4">
          <h5 className="fw-bold">Unmatch this person?</h5>
          <p>
            You will remove <b>{unmatchTarget?.name}</b> from your matches and chats.
            <br />
            This cannot be undone.
          </p>
          <div className="d-flex justify-content-center gap-3 mt-3">
            <Button variant="outline-secondary" onClick={() => setUnmatchTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleUnmatch}>
              Unmatch
            </Button>
          </div>
        </Modal.Body>
      </Modal>

      {/* CLEAR CHAT CONFIRM */}
      <Modal show={!!clearTarget} onHide={() => setClearTarget(null)} centered>
        <Modal.Body className="text-center p-4">
          <h5 className="fw-bold">Clear conversation?</h5>
          <p>
            This will delete your entire chat history with <b>{clearTarget?.name}</b>.
            <br />
            Your match will remain.
          </p>

          <div className="d-flex justify-content-center gap-3 mt-3">
            <Button variant="outline-secondary" onClick={() => setClearTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleClearChat}>
              Clear Chat
            </Button>
          </div>
        </Modal.Body>
      </Modal>
    </div>
  );
}

export default Dashboard;

