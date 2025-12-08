import React, { useState, useEffect, useRef } from "react";
import io from "socket.io-client";
import axios from "axios";
import { Form, Button, Card, Spinner } from "react-bootstrap";

const socket = io("http://localhost:5000"); // ✅ connect to backend socket

const ChatBox = ({ currentUserId, selectedUser, onNewLastMessage }) => {
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState("");
  const [loading, setLoading] = useState(true);
  const messageEndRef = useRef(null);

  // ------------------ helper: format time (IST style) ------------------
  const formatTime = (dateValue) => {
    if (!dateValue) return "";
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // ------------------ update last message in sidebar ------------------
  const reportLastMessage = (msgText) => {
    if (onNewLastMessage && selectedUser?._id) {
      onNewLastMessage(selectedUser._id, msgText);
    }
  };

  // auto-scroll to bottom on new messages
  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ------------------ load chat history ------------------
  useEffect(() => {
    const fetchMessages = async () => {
      if (!selectedUser?._id) return;
      try {
        const { data } = await axios.get(
          `http://localhost:5000/api/chat/${currentUserId}/${selectedUser._id}`
        );

        const normalized = (data || []).map((m) => ({
          ...m,
          createdAt: m.createdAt || m.timestamp || m.created_at || m.date,
        }));

        setMessages(normalized);

        if (normalized.length > 0) {
          reportLastMessage(normalized[normalized.length - 1].message);
        }
      } catch (err) {
        console.error("❌ Error fetching chat:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchMessages();
  }, [selectedUser, currentUserId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------ socket: receive + seen updates ------------------
  useEffect(() => {
    if (currentUserId) {
      socket.emit("joinRoom", currentUserId);
    }

    const handleReceiveMessage = (msg) => {
      // only append if it is from the selected user to me
      if (
        msg.senderId === selectedUser?._id &&
        msg.receiverId === currentUserId
      ) {
        const withMeta = {
          ...msg,
          createdAt: msg.createdAt || new Date().toISOString(),
        };

        setMessages((prev) => [...prev, withMeta]);
        reportLastMessage(withMeta.message);

        // viewer (me) has chat open: mark their sent messages as seen
        socket.emit("markMessagesSeen", {
          viewerId: currentUserId,
          partnerId: selectedUser._id,
        });
      }
    };

    const handleMessagesSeenUpdate = (payload) => {
      // expected shape: { viewerId, partnerId }
      if (!payload || !selectedUser?._id || !currentUserId) return;

      const { viewerId, partnerId } = payload;

      // if my chat partner is the viewer and I am the partnerId,
      // mark all my outgoing messages in this chat as seen
      if (viewerId === selectedUser._id && partnerId === currentUserId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.senderId === currentUserId ? { ...m, seen: true } : m
          )
        );
      }
    };

    socket.on("receiveMessage", handleReceiveMessage);
    socket.on("messagesSeenUpdate", handleMessagesSeenUpdate);

    return () => {
      socket.off("receiveMessage", handleReceiveMessage);
      socket.off("messagesSeenUpdate", handleMessagesSeenUpdate);
    };
  }, [selectedUser, currentUserId]); // eslint-disable-line react-hooks/exhaustive-deps

  // when we open a chat with unread incoming messages, mark them seen
  useEffect(() => {
    if (!currentUserId || !selectedUser?._id || messages.length === 0) return;

    const hasIncomingUnseen = messages.some(
      (m) => m.senderId === selectedUser._id && !m.seen
    );

    if (hasIncomingUnseen) {
      socket.emit("markMessagesSeen", {
        viewerId: currentUserId,
        partnerId: selectedUser._id,
      });

      // optimistic update: mark their messages as seen locally
      setMessages((prev) =>
        prev.map((m) =>
          m.senderId === selectedUser._id ? { ...m, seen: true } : m
        )
      );
    }
  }, [messages, currentUserId, selectedUser]);

  // ------------------ send message ------------------
  const handleSendMessage = () => {
    if (!messageInput.trim() || !selectedUser?._id) return;

    const newMessage = {
      senderId: currentUserId,
      receiverId: selectedUser._id,
      message: messageInput.trim(),
    };

    socket.emit("sendMessage", newMessage);

    const localCopy = {
      ...newMessage,
      createdAt: new Date().toISOString(),
      seen: false, // will flip to true when other side views
    };

    setMessages((prev) => [...prev, localCopy]);
    reportLastMessage(localCopy.message);
    setMessageInput("");
  };

  if (!selectedUser) {
    return (
      <div
        className="d-flex align-items-center justify-content-center vh-100"
        style={{
          fontFamily: "Poppins, Inter, sans-serif",
          background: "linear-gradient(135deg, #e8d9ff, #d0e7ff)",
          color: "#7c769a",
        }}
      >
        <h5>Select a user to start chatting 💬</h5>
      </div>
    );
  }

  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center"
      style={{
        minHeight: "90vh",
        background:
          "radial-gradient(circle at top, #efe7ff 0%, #d0e7ff 55%, #e8d9ff 100%)",
        fontFamily: "Poppins, Inter, sans-serif",
      }}
    >
      <Card
        className="shadow-lg p-3 rounded-4"
        style={{
          width: "440px",
          maxWidth: "95vw",
          background: "rgba(255, 255, 255, 0.9)",
          backdropFilter: "blur(18px)",
          border: "1px solid rgba(176,164,224,0.55)",
          boxShadow: "0 14px 34px rgba(75,59,116,0.28)",
        }}
      >
        {/* Header */}
        <div
          className="d-flex align-items-center mb-3"
          style={{
            borderBottom: "1px solid rgba(200,190,235,0.85)",
            paddingBottom: "10px",
          }}
        >
          <img
            src={
              selectedUser.profilePhoto
                ? `http://localhost:5000${selectedUser.profilePhoto}`
                : "/default-avatar.png"
            }
            alt={selectedUser.name}
            className="rounded-circle me-3"
            style={{
              width: "48px",
              height: "48px",
              objectFit: "cover",
              boxShadow: "0 4px 12px rgba(107,91,184,0.45)",
            }}
          />
          <div>
            <h5
              className="fw-semibold mb-0"
              style={{
                color: "#3e315f",
                letterSpacing: "0.02em",
                fontSize: "1.02rem",
              }}
            >
              {selectedUser.name}
            </h5>
            <small
              className="text-muted"
              style={{ color: "#9a93bb", fontSize: "0.78rem" }}
            >
              Chat live now
            </small>
          </div>
        </div>

        {/* Chat Messages */}
        <div
          style={{
            maxHeight: "410px",
            overflowY: "auto",
            padding: "8px",
            background:
              "linear-gradient(135deg, rgba(247,245,255,0.9), rgba(232,238,255,0.9))",
            borderRadius: "14px",
          }}
        >
          {loading ? (
            <div className="d-flex justify-content-center my-4">
              <Spinner animation="border" variant="primary" />
            </div>
          ) : messages.length > 0 ? (
            messages.map((msg, i) => {
              const isOwn = msg.senderId === currentUserId;

              return (
                <div
                  key={i}
                  className={`d-flex mb-2 ${
                    isOwn ? "justify-content-end" : "justify-content-start"
                  }`}
                >
                  <div
                    style={{
                      background: isOwn
                        ? "linear-gradient(135deg, #7c6fb1, #5f8edc)"
                        : "linear-gradient(135deg, #ffffff, #ecebff)",
                      color: isOwn ? "#ffffff" : "#3d325e",
                      padding: "8px 12px 6px 12px",
                      borderRadius: isOwn
                        ? "16px 16px 4px 16px"
                        : "16px 16px 16px 4px",
                      maxWidth: "72%",
                      fontSize: "0.9rem",
                      wordBreak: "break-word",
                      boxShadow: isOwn
                        ? "0 4px 10px rgba(95,142,220,0.45)"
                        : "0 2px 8px rgba(137,128,194,0.35)",
                      position: "relative",
                    }}
                  >
                    <div>{msg.message}</div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        marginTop: "4px",
                        fontSize: "0.7rem",
                        opacity: 0.9,
                        gap: "4px",
                        alignItems: "center",
                      }}
                    >
                      <span
                        style={{
                          color: isOwn ? "rgba(255,255,255,0.9)" : "#7f779f",
                        }}
                      >
                        {formatTime(msg.createdAt)}
                      </span>
                      {isOwn && (
                        <span
                          style={{
                            color: msg.seen
                              ? "rgba(222,255,233,0.95)"
                              : "rgba(230,235,255,0.9)",
                            fontWeight: 500,
                          }}
                        >
                          {msg.seen ? "Seen" : "Sent"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <p
              className="text-center text-muted"
              style={{ color: "#9b96b8", fontSize: "0.9rem" }}
            >
              No messages yet. Say hi 👋
            </p>
          )}
          <div ref={messageEndRef} />
        </div>

        {/* Input */}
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
              borderRadius: "999px",
              border: "1px solid #c7c3e8",
              padding: "10px 15px",
              fontSize: "0.95rem",
              boxShadow: "0 2px 6px rgba(195,187,233,0.4)",
              backgroundColor: "rgba(255,255,255,0.96)",
            }}
          />
          <Button
            variant="primary"
            type="submit"
            className="ms-2 px-4 fw-semibold"
            style={{
              borderRadius: "999px",
              background: "linear-gradient(135deg, #7c6fb1, #5f8edc)",
              border: "none",
              boxShadow: "0 4px 12px rgba(95,142,220,0.5)",
              fontSize: "0.9rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              paddingInline: "18px",
              letterSpacing: "0.03em",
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
