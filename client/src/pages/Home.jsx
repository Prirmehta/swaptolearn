import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

function Home() {
  const navigate = useNavigate();
  const [fadeIn, setFadeIn] = useState(false);

  useEffect(() => {
    // trigger fade-in after component mounts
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
        background: "linear-gradient(135deg, #4fd1c5 0%, #1a9cb7 100%)",
        color: "#ffffff",
        cursor: "pointer",
        fontFamily: "Poppins, sans-serif",
        textAlign: "center",
        transition: "all 0.6s ease-in-out",
        opacity: fadeIn ? 1 : 0,
      }}
    >
      <div
        style={{
          transform: fadeIn ? "scale(1)" : "scale(0.95)",
          transition: "transform 0.8s ease, color 0.3s ease",
        }}
      >
        <h1
          style={{
            fontSize: "4.5rem",
            fontWeight: "700",
            letterSpacing: "1px",
            marginBottom: "1rem",
            textTransform: "uppercase",
            textShadow: "0 3px 10px rgba(0,0,0,0.25)",
            transition: "color 0.3s ease, transform 0.3s ease",
          }}
          onMouseEnter={(e) => {
            e.target.style.color = "#d1f7f2";
            e.target.style.transform = "scale(1.05)";
          }}
          onMouseLeave={(e) => {
            e.target.style.color = "#ffffff";
            e.target.style.transform = "scale(1)";
          }}
        >
          Swap To Learn
        </h1>

        <p
          style={{
            fontSize: "1.3rem",
            color: "rgba(255,255,255,0.95)",
            maxWidth: "700px",
            marginBottom: "0.8rem",
            fontStyle: "italic",
            transition: "color 0.3s ease",
          }}
          onMouseEnter={(e) => (e.target.style.color = "#e1faf6")}
          onMouseLeave={(e) => (e.target.style.color = "rgba(255,255,255,0.95)")}
        >
          “The beautiful thing about learning is that nobody can take it away from you.”
        </p>

        <p
          style={{
            fontSize: "1.1rem",
            color: "rgba(255,255,255,0.9)",
            letterSpacing: "1px",
            textTransform: "uppercase",
            marginBottom: "1rem",
          }}
        >
          Learn • Teach • Grow
        </p>

        <p
          style={{
            marginTop: "1.5rem",
            fontSize: "0.95rem",
            color: "rgba(255,255,255,0.8)",
            textTransform: "lowercase",
            letterSpacing: "0.5px",
          }}
        >
          peer-to-peer learning platform
        </p>
      </div>
    </div>
  );
}

export default Home;
