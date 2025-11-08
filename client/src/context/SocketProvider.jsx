import React, { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { io } from "socket.io-client";

const SocketCtx = createContext(null);

export function SocketProvider({ children }) {
  const socketRef = useRef(null);

  const socket = useMemo(() => {
    if (typeof window === "undefined") return null;
    const token = localStorage.getItem("token");
    if (!token) return null;

    // Point to your backend server origin
    const s = io("http://localhost:5000", {
      transports: ["websocket"],
      auth: { token }, // backend will read this for auth
    });
    socketRef.current = s;
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // create only once on mount

  useEffect(() => {
    const s = socketRef.current;
    if (!s) return;
    // Optional: basic connection logs
    s.on("connect", () => console.log("🔌 Socket connected:", s.id));
    s.on("disconnect", () => console.log("🔌 Socket disconnected"));

    return () => {
      s.off("connect");
      s.off("disconnect");
      s.close();
    };
  }, []);

  return <SocketCtx.Provider value={socketRef.current}>{children}</SocketCtx.Provider>;
}

export function useSocket() {
  return useContext(SocketCtx);
}
