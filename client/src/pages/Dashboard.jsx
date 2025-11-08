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
} from "react-bootstrap";
import {
  BiChat,
  BiHeart,
  BiVideo,
  BiUserCircle,
  BiLogOut,
} from "react-icons/bi";
import io from "socket.io-client";
import SkillSwap from "./SkillSwap";

const socket = io("http://localhost:5000"); // ✅ connect to backend server

function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();

  const [activeSection, setActiveSection] = useState("heart");
  const [matchPopup, setMatchPopup] = useState(false);
  const [matchedUser, setMatchedUser] = useState(null);
  const [selectedChatUser, setSelectedChatUser] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const section = params.get("section");
    if (section) setActiveSection(section);
  }, [location.search]);

  // ✅ Listen for real-time match events
  useEffect(() => {
    socket.on("match:created", (data) => {
      setMatchedUser(data);
      setMatchPopup(true);
    });

    return () => {
      socket.off("match:created");
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/auth");
  };

  const handleProfileEdit = () => {
    navigate("/profile");
  };

  const handleGoToChat = () => {
    setMatchPopup(false);
    setActiveSection("chat");
    setSelectedChatUser(matchedUser);
    navigate("/dashboard?section=chat");
  };

  return (
    <div
      style={{
        height: "100vh",
        background: "linear-gradient(135deg, #e6f0ff, #f9f9ff, #f3f0ff)",
        overflow: "hidden", // ✅ no scroll
      }}
    >
      {/* ✅ Blended, fixed Navigation Bar */}
      <Navbar
        expand="lg"
        fixed="top"
        className="shadow-sm"
        style={{
          background: "rgba(255, 255, 255, 0.65)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(255,255,255,0.4)",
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
              fontWeight: "bold",
              color: "#1f2a89ff",
              cursor: "pointer",
              fontSize: "1.4rem",
              transition: "color 0.2s ease",
            }}
            onMouseEnter={(e) => (e.target.style.color = "#6a1b9a")}
            onMouseLeave={(e) => (e.target.style.color = "#4a148c")}
          >
            SwapToLearn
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
                  (e.currentTarget.style.transform = "scale(1.2)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.transform = "scale(1)")
                }
              >
                <BiHeart
                  size={28}
                  color={activeSection === "heart" ? "#dc3545" : "#6c757d"}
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
                  (e.currentTarget.style.transform = "scale(1.2)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.transform = "scale(1)")
                }
              >
                <BiChat
                  size={28}
                  color={activeSection === "chat" ? "#0d6efd" : "#6c757d"}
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
                  (e.currentTarget.style.transform = "scale(1.2)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.transform = "scale(1)")
                }
              >
                <BiVideo
                  size={28}
                  color={activeSection === "video" ? "#198754" : "#6c757d"}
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
                    (e.currentTarget.style.transform = "scale(1.15)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.transform = "scale(1)")
                  }
                >
                  <BiUserCircle size={30} color="#212529" />
                </Dropdown.Toggle>

                <Dropdown.Menu className="shadow-sm border-0 rounded-3">
                  <Dropdown.Item onClick={handleProfileEdit}>
                    Edit Profile
                  </Dropdown.Item>
                  <Dropdown.Divider />
                  <Dropdown.Item onClick={handleLogout}>
                    <BiLogOut className="me-2" />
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

        {activeSection === "chat" && selectedChatUser ? (
          <ChatBox
            currentUserId={localStorage.getItem("userId")}
            selectedUser={selectedChatUser}
          />
        ) : activeSection === "chat" ? (
          <div
            style={{
              paddingTop: "120px",
              fontFamily: "Inter, sans-serif",
              color: "#4a148c",
            }}
          >
            <h3>💬 Chat Section</h3>
            <p className="text-muted">Start chatting with your matched users.</p>
          </div>
        ) : null}

        {activeSection === "video" && (
          <div
            style={{
              paddingTop: "120px",
              fontFamily: "Inter, sans-serif",
              color: "#1b5e20",
            }}
          >
            <h3>🎥 Video Call Section</h3>
            <p className="text-muted">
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
        <Modal.Body className="text-center p-4">
          <h4 className="fw-bold text-success mb-3">🎉 It's a Match!</h4>
          <p className="text-muted mb-3">
            You and {matchedUser?.name || "someone"} like each other!
          </p>
          {matchedUser?.profilePhoto && (
            <img
              src={`http://localhost:5000${matchedUser.profilePhoto}`}
              alt={matchedUser.name}
              style={{
                width: "90px",
                height: "90px",
                borderRadius: "50%",
                objectFit: "cover",
                marginBottom: "10px",
              }}
            />
          )}
          <div className="d-flex justify-content-center gap-3 mt-3">
            <Button variant="primary" onClick={handleGoToChat}>
              Go to Chat 💬
            </Button>
            <Button
              variant="outline-secondary"
              onClick={() => setMatchPopup(false)}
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
