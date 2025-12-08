import { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

function Auth() {
  const [isRegister, setIsRegister] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const endpoint = isRegister
        ? "http://localhost:5000/api/register"
        : "http://localhost:5000/api/login";

      const { data } = await axios.post(endpoint, formData);
      setMessage(data.message);

      if (data.token) {
        // ✅ Save login details
        localStorage.setItem("token", data.token);
        localStorage.setItem("userId", data.userId);

        // ✅ Redirect based on profile existence
        if (data.hasProfile) {
          // ⬇️⬇️ THIS LINE CHANGED
          navigate("/dashboard?section=heart"); // default: SkillSwap page
        } else {
          navigate("/profile"); // user must create profile
        }
      }
    } catch (err) {
      setMessage(err.response?.data?.message || "Something went wrong");
    }
  };

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        background: "linear-gradient(135deg, #e8d9ff 0%, #d0e7ff 100%)",
        fontFamily: "Poppins, Inter, sans-serif",
      }}
    >
      <div
        style={{
          background: "rgba(255,255,255,0.92)",
          padding: "2.3rem 3.1rem",
          borderRadius: "1.2rem",
          boxShadow: "0 10px 30px rgba(75, 59, 116, 0.18)",
          width: "360px",
          textAlign: "center",
          backdropFilter: "blur(10px)",
        }}
      >
        <h2
          style={{
            marginBottom: "1.5rem",
            color: "#4b3b74",
            fontWeight: 700,
            letterSpacing: "0.5px",
          }}
        >
          {isRegister ? "Create Account" : "Welcome Back"}
        </h2>
         <p
          style={{
            color: "#6b7280",
            fontSize: "0.9rem",
            marginBottom: "2rem",
          }}
        >
          {isRegister ? "Join SwapToLearn today" : "Sign in to continue learning"}
        </p>

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <input
              type="text"
              name="name"
              placeholder="Full Name"
              value={formData.name}
              onChange={handleChange}
              required
              style={inputStyle}
            />
          )}

          <input
            type="email"
            name="email"
            placeholder="Email"
            value={formData.email}
            onChange={handleChange}
            required
            style={inputStyle}
          />

          <input
            type="password"
            name="password"
            placeholder="Password"
            value={formData.password}
            onChange={handleChange}
            required
            style={inputStyle}
          />

          {isRegister && (
            <input
              type="password"
              name="confirmPassword"
              placeholder="Confirm Password"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
              style={inputStyle}
            />
          )}

          <button
            type="submit"
            style={{
              background:
                "linear-gradient(135deg, #7c6fb1 0%, #5f8edc 100%)",
              color: "#ffffff",
              border: "none",
              padding: "0.7rem 2rem",
              borderRadius: "0.6rem",
              cursor: "pointer",
              width: "100%",
              marginTop: "1rem",
              fontWeight: "600",
              fontSize: "1rem",
              boxShadow: "0 6px 16px rgba(95, 142, 220, 0.35)",
              transition: "transform 0.15s ease, box-shadow 0.15s ease",
            }}
            onMouseEnter={(e) => {
              e.target.style.transform = "translateY(-1px)";
              e.target.style.boxShadow =
                "0 8px 18px rgba(95, 142, 220, 0.4)";
            }}
            onMouseLeave={(e) => {
              e.target.style.transform = "translateY(0)";
              e.target.style.boxShadow =
                "0 6px 16px rgba(95, 142, 220, 0.35)";
            }}
          >
            {isRegister ? "Register" : "Login"}
          </button>
        </form>

        <p
          style={{
            marginTop: "1.2rem",
            color: "#5d547f",
            fontSize: "0.95rem",
          }}
        >
          {isRegister ? "Already have an account?" : "Not registered yet?"}{" "}
          <span
            style={{
              color: "#6b5bb8",
              cursor: "pointer",
              fontWeight: "600",
              textDecoration: "none",
            }}
            onClick={() => setIsRegister(!isRegister)}
          >
            {isRegister ? "Login" : "Register"}
          </span>
        </p>

        {message && (
          <p
            style={{
              marginTop: "1rem",
              color: "#d9534f",
              fontSize: "0.9rem",
            }}
          >
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

const inputStyle = {
  display: "block",
  width: "100%",
  marginBottom: "0.9rem",
  padding: "0.7rem",
  border: "1px solid rgba(123, 111, 177, 0.35)",
  borderRadius: "0.5rem",
  fontSize: "0.95rem",
  outline: "none",
  backgroundColor: "rgba(255,255,255,0.96)",
  color: "#3f345f",
};

export default Auth;
