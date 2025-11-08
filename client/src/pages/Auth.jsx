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
          navigate("/dashboard"); // user already made profile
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
        background: "linear-gradient(135deg, #1a9cb7 0%, #4fd1c5 100%)",
        fontFamily: "Poppins, sans-serif",
      }}
    >
      <div
        style={{
          background: "#fff",
          padding: "2rem 3rem",
          borderRadius: "1rem",
          boxShadow: "0 4px 10px rgba(0,0,0,0.1)",
          width: "350px",
          textAlign: "center",
        }}
      >
        <h2 style={{ marginBottom: "1.5rem", color: "#1a9cb7" }}>
          {isRegister ? "Create Account" : "Welcome Back"}
        </h2>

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
              backgroundColor: "#1a9cb7",
              color: "#fff",
              border: "none",
              padding: "0.7rem 2rem",
              borderRadius: "0.5rem",
              cursor: "pointer",
              width: "100%",
              marginTop: "1rem",
              fontWeight: "600",
              fontSize: "1rem",
            }}
          >
            {isRegister ? "Register" : "Login"}
          </button>
        </form>

        <p style={{ marginTop: "1rem", color: "#555" }}>
          {isRegister ? "Already have an account?" : "Not registered yet?"}{" "}
          <span
            style={{ color: "#1a9cb7", cursor: "pointer", fontWeight: "600" }}
            onClick={() => setIsRegister(!isRegister)}
          >
            {isRegister ? "Login" : "Register"}
          </span>
        </p>

        {message && (
          <p style={{ marginTop: "1rem", color: "#d9534f", fontSize: "0.9rem" }}>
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
  marginBottom: "1rem",
  padding: "0.7rem",
  border: "1px solid #ddd",
  borderRadius: "0.4rem",
  fontSize: "0.95rem",
};

export default Auth;
