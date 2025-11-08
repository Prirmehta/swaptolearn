import React, { useState, useEffect, useRef } from "react";
import io from "socket.io-client";
import axios from "axios";
import { Form, Button, Card, Spinner } from "react-bootstrap";

const socket = io("http://localhost:5000"); // ✅ connect to backend socket

const ChatBox = ({ currentUserId, selectedUser }) => {
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState("");
  const [loading, setLoading] = useState(true);
  const messageEndRef = useRef(null);

  // ✅ Scroll to latest message when chat updates
  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ✅ Load chat history
  useEffect(() => {
    const fetchMessages = async () => {
      if (!selectedUser?._id) return;
      try {
        const { data } = await axios.get(
          `http://localhost:5000/api/chat/${currentUserId}/${selectedUser._id}`
        );
        setMessages(data);
      } catch (err) {
        console.error("❌ Error fetching chat:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchMessages();
  }, [selectedUser, currentUserId]);

  // ✅ Join socket room
  useEffect(() => {
    if (currentUserId) {
      socket.emit("joinRoom", currentUserId);
    }

    // ✅ Listen for incoming messages
    socket.on("receiveMessage", (msg) => {
      if (msg.senderId === selectedUser?._id) {
        setMessages((prev) => [...prev, msg]);
      }
    });

    return () => {
      socket.off("receiveMessage");
    };
  }, [selectedUser, currentUserId]);

  // ✅ Send message
  const handleSendMessage = () => {
    if (!messageInput.trim()) return;

    const newMessage = {
      senderId: currentUserId,
      receiverId: selectedUser._id,
      message: messageInput.trim(),
    };

    socket.emit("sendMessage", newMessage);
    setMessages((prev) => [...prev, { ...newMessage, createdAt: new Date() }]);
    setMessageInput("");
  };

  if (!selectedUser) {
    return (
      <div className="d-flex align-items-center justify-content-center vh-100 text-secondary">
        <h5>Select a user to start chatting 💬</h5>
      </div>
    );
  }

  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center"
      style={{
        minHeight: "90vh",
        background: "linear-gradient(135deg, #e6f0ff, #f9f9ff, #f3f0ff)",
        fontFamily: "Inter, sans-serif",
      }}
    >
      <Card
        className="shadow-lg p-3 rounded-4"
        style={{
          width: "420px",
          background: "rgba(255, 255, 255, 0.7)",
          backdropFilter: "blur(10px)",
          border: "1px solid rgba(255,255,255,0.4)",
        }}
      >
        {/* ✅ Header */}
        <div
          className="d-flex align-items-center mb-3"
          style={{ borderBottom: "1px solid #ddd", paddingBottom: "10px" }}
        >
          <img
            src={
              selectedUser.profilePhoto
                ? `http://localhost:5000${selectedUser.profilePhoto}`
                : "/default-avatar.png"
            }
            alt={selectedUser.name}
            className="rounded-circle me-3"
            style={{ width: "50px", height: "50px", objectFit: "cover" }}
          />
          <div>
            <h5 className="fw-bold mb-0" style={{ color: "#4a148c" }}>
              {selectedUser.name}
            </h5>
            <small className="text-muted">Chat live now</small>
          </div>
        </div>

        {/* ✅ Chat Messages */}
        <div
          style={{
            maxHeight: "400px",
            overflowY: "auto",
            padding: "10px",
            background: "rgba(255,255,255,0.6)",
            borderRadius: "10px",
          }}
        >
          {loading ? (
            <div className="d-flex justify-content-center my-4">
              <Spinner animation="border" variant="primary" />
            </div>
          ) : messages.length > 0 ? (
            messages.map((msg, i) => (
              <div
                key={i}
                className={`d-flex mb-2 ${
                  msg.senderId === currentUserId
                    ? "justify-content-end"
                    : "justify-content-start"
                }`}
              >
                <div
                  style={{
                    background:
                      msg.senderId === currentUserId
                        ? "linear-gradient(135deg, #7e57c2, #9575cd)"
                        : "linear-gradient(135deg, #f5f5f5, #e8eaf6)",
                    color: msg.senderId === currentUserId ? "white" : "#333",
                    padding: "8px 14px",
                    borderRadius:
                      msg.senderId === currentUserId
                        ? "16px 16px 0 16px"
                        : "16px 16px 16px 0",
                    maxWidth: "70%",
                    fontSize: "0.9rem",
                    wordBreak: "break-word",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.1)",
                  }}
                >
                  {msg.message}
                </div>
              </div>
            ))
          ) : (
            <p className="text-center text-muted">No messages yet.</p>
          )}
          <div ref={messageEndRef} />
        </div>

        {/* ✅ Input Field */}
        <Form
          className="mt-3 d-flex"
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
        >
          <Form.Control
            type="text"
            placeholder="Type a message..."
            value={messageInput}
            onChange={(e) => setMessageInput(e.target.value)}
            style={{
              borderRadius: "20px",
              border: "1px solid #ccc",
              padding: "10px 15px",
            }}
          />
          <Button
            variant="primary"
            type="submit"
            className="ms-2 px-4 fw-semibold"
            style={{
              borderRadius: "20px",
              background: "linear-gradient(135deg, #6a1b9a, #8e24aa)",
              border: "none",
            }}
          >
            Send
          </Button>
        </Form>
      </Card>
    </div>
  );
};

export default ChatBox;
