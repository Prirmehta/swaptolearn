import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

function Home() {
  const navigate = useNavigate();
  const [fadeIn, setFadeIn] = useState(false);

  useEffect(() => {
    setTimeout(() => setFadeIn(true), 100);
  }, []);

  const handleClick = () => {
    navigate("/auth");
  };

  return (
    <div
      onClick={handleClick}
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        background: "linear-gradient(135deg, #e8d9ff 0%, #d0e7ff 100%)",
        color: "#4b3b74",
        cursor: "pointer",
        textAlign: "center",
        fontFamily: "Poppins, Inter, sans-serif",
        transition: "opacity 0.7s ease, transform 0.7s ease",
        opacity: fadeIn ? 1 : 0,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* INLINE KEYFRAMES */}
      <style>
        {`
          @keyframes floatBubble {
            0% { transform: translateY(0) translateX(0); }
            50% { transform: translateY(-25px) translateX(12px) scale(1.07); }
            100% { transform: translateY(0) translateX(0); }
          }
        `}
      </style>

      {/* FLOATING EMOJIS */}
      {emojiList.map((emoji, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            top: emoji.top,
            left: emoji.left,
            fontSize: emoji.size,
            opacity: 0.18,
            animation: `floatBubble ${emoji.duration}s ease-in-out infinite`,
            animationDelay: `${emoji.delay}s`,
            pointerEvents: "none",
          }}
        >
          {emoji.icon}
        </div>
      ))}

      {/* MAIN CONTENT */}
      <div
        style={{
          transform: fadeIn ? "scale(1)" : "scale(0.92)",
          transition: "transform 0.9s ease",
        }}
      >
        <h1
          style={titleStyle}
          onMouseEnter={(e) => {
            e.target.style.transform = "scale(1.07)";
            e.target.style.textShadow =
              "0 0 15px rgba(0,0,0,0.15), 0 0 25px rgba(0,0,0,0.08)";
          }}
          onMouseLeave={(e) => {
            e.target.style.transform = "scale(1)";
            e.target.style.textShadow = "0 3px 10px rgba(0,0,0,0.15)";
          }}
        >
          Swap To Learn
        </h1>

        <p
          style={{
            fontSize: "1.05rem",
            color: "rgba(60, 50, 90, 0.8)",
            letterSpacing: "1px",
            textTransform: "uppercase",
            marginBottom: "1rem",
            fontWeight: 500,
          }}
        >
          Learn • Teach • Grow
        </p>

        <p
          style={{
            marginTop: "1.4rem",
            fontSize: "0.95rem",
            opacity: 0.7,
            letterSpacing: "0.6px",
            fontWeight: 300,
            color: "#4b3b74",
          }}
        >
          A peer-to-peer learning platform
        </p>
      </div>
    </div>
  );
}

/* EMOJI LIST */
const emojiList = [
  { icon: "💻", top: "12%", left: "8%", size: "2.4rem", delay: 0, duration: 9 },
  { icon: "🎨", top: "30%", left: "18%", size: "2.3rem", delay: 1, duration: 8 },
  { icon: "🎧", top: "72%", left: "10%", size: "2.4rem", delay: 0.5, duration: 10 },
  { icon: "📚", top: "55%", left: "90%", size: "2.5rem", delay: 1.2, duration: 7 },
  { icon: "✏️", top: "15%", left: "82%", size: "2.2rem", delay: 0.3, duration: 9 },
  { icon: "🧠", top: "80%", left: "75%", size: "2.8rem", delay: 1.7, duration: 11 },
  { icon: "🔧", top: "40%", left: "60%", size: "2.3rem", delay: 2, duration: 8 },
  { icon: "📈", top: "65%", left: "30%", size: "2.4rem", delay: 1.4, duration: 7 },
  { icon: "🔤", top: "50%", left: "5%", size: "2.6rem", delay: 2.2, duration: 10 },
  { icon: "🎤", top: "22%", left: "50%", size: "2.5rem", delay: 1.9, duration: 9 },
  { icon: "📝", top: "5%", left: "40%", size: "2.4rem", delay: 2.4, duration: 10 },
  { icon: "🚀", top: "88%", left: "20%", size: "2.7rem", delay: 1.5, duration: 12 },
  { icon: "🌐", top: "35%", left: "70%", size: "2.6rem", delay: 2.1, duration: 9 },
];

const titleStyle = {
  fontSize: "4rem",
  fontWeight: "700",
  letterSpacing: "1px",
  marginBottom: "0.8rem",
  textTransform: "uppercase",
  textShadow: "0 3px 10px rgba(0,0,0,0.15)",
  transition: "transform 0.3s ease, text-shadow 0.3s ease",
};

export default Home;
