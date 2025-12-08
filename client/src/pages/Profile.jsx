import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
  Form,
  Button,
  Container,
  Row,
  Col,
  Badge,
  Card,
  Image,
} from "react-bootstrap";

const Profile = () => {
  const [profileData, setProfileData] = useState({
    name: "",
    age: "",
    course: "",
    specialization: "",
    skillsLearnt: [],
    skillsToLearn: [],
    about: "",
    document: null,
    profilePicture: null,
  });

  const [previewImage, setPreviewImage] = useState(null);
  const [selectedLearnt, setSelectedLearnt] = useState("");
  const [selectedToLearn, setSelectedToLearn] = useState("");
  const [customLearnt, setCustomLearnt] = useState("");
  const [customToLearn, setCustomToLearn] = useState("");
  const [showCustomLearnt, setShowCustomLearnt] = useState(false);
  const [showCustomToLearn, setShowCustomToLearn] = useState(false);

  const navigate = useNavigate();

  const skillsOptions = [
    "React",
    "Node.js",
    "Python",
    "Java",
    "C++",
    "UI/UX Design",
    "Machine Learning",
    "Public Speaking",
    "Leadership",
    "SQL",
    "Photography",
    "Video Editing",
    "Cybersecurity",
    "HTML/CSS",
    "Data Analysis",
    "Networking",
    "Other",
  ];

  const specializationOptions = {
    BTech: [
      "Computer Science",
      "Information Technology",
      "Electronics",
      "Mechanical",
      "Civil",
      "Electrical",
    ],
    BCom: [
      "Accounting",
      "Finance",
      "Marketing",
      "Business Analytics",
      "Economics",
    ],
  };

  // ✅ Auto-load saved data from backend when Edit Profile is opened
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const userId = localStorage.getItem("userId");
        if (!userId) return;

        const res = await axios.get(
          `http://localhost:5000/api/profile/${userId}`
        );
        if (res.data.profile) {
          const profile = res.data.profile;
          setProfileData({
            name: profile.name || "",
            age: profile.age || "",
            course: profile.education || "",
            specialization: profile.degree || "",
            skillsLearnt: profile.skillsHave || [],
            skillsToLearn: profile.skillsWant || [],
            about: profile.about || "",
            document: null,
            profilePicture: null,
          });

          if (profile.profilePhoto) {
            setPreviewImage(`http://localhost:5000${profile.profilePhoto}`);
          }
        }
      } catch (err) {
        console.error("Error loading profile:", err);
      }
    };
    fetchProfile();
  }, []);

  const handleAddSkill = (type) => {
    if (type === "learnt") {
      if (selectedLearnt === "Other") {
        setShowCustomLearnt(true);
      } else if (
        selectedLearnt &&
        !profileData.skillsLearnt.includes(selectedLearnt)
      ) {
        setProfileData({
          ...profileData,
          skillsLearnt: [...profileData.skillsLearnt, selectedLearnt],
        });
        setSelectedLearnt("");
      }
    }

    if (type === "toLearn") {
      if (selectedToLearn === "Other") {
        setShowCustomToLearn(true);
      } else if (
        selectedToLearn &&
        !profileData.skillsToLearn.includes(selectedToLearn)
      ) {
        setProfileData({
          ...profileData,
          skillsToLearn: [...profileData.skillsToLearn, selectedToLearn],
        });
        setSelectedToLearn("");
      }
    }
  };

  const handleAddCustomSkill = (type) => {
    if (type === "learnt" && customLearnt.trim()) {
      setProfileData({
        ...profileData,
        skillsLearnt: [...profileData.skillsLearnt, customLearnt.trim()],
      });
      setCustomLearnt("");
      setShowCustomLearnt(false);
    } else if (type === "toLearn" && customToLearn.trim()) {
      setProfileData({
        ...profileData,
        skillsToLearn: [...profileData.skillsToLearn, customToLearn.trim()],
      });
      setCustomToLearn("");
      setShowCustomToLearn(false);
    }
  };

  const handleRemoveSkill = (type, skill) => {
    if (type === "learnt") {
      setProfileData({
        ...profileData,
        skillsLearnt: profileData.skillsLearnt.filter((s) => s !== skill),
      });
    } else {
      setProfileData({
        ...profileData,
        skillsToLearn: profileData.skillsToLearn.filter((s) => s !== skill),
      });
    }
  };

  const handleProfilePictureChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setProfileData({ ...profileData, profilePicture: file });
      setPreviewImage(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const userId = localStorage.getItem("userId");

      if (!userId || userId === "null" || userId === "undefined") {
        alert("Login again — userId missing or invalid.");
        navigate("/auth");
        return;
      }

      const formDataToSend = new FormData();
      formDataToSend.append("userId", userId);
      formDataToSend.append("education", profileData.course);
      formDataToSend.append("degree", profileData.specialization);
      formDataToSend.append(
        "skillsHave",
        profileData.skillsLearnt.join(",")
      );
      formDataToSend.append(
        "skillsWant",
        profileData.skillsToLearn.join(",")
      );
      formDataToSend.append("yearCompleted", profileData.age);
      formDataToSend.append("about", profileData.about);
      formDataToSend.append("name", profileData.name);
      formDataToSend.append("age", profileData.age);

      if (profileData.document) {
        formDataToSend.append("document", profileData.document);
      }

      if (profileData.profilePicture) {
        formDataToSend.append("profilePhoto", profileData.profilePicture);
      }

      const res = await axios.post(
        "http://localhost:5000/api/profile",
        formDataToSend,
        {
          headers: { "Content-Type": "multipart/form-data" },
        }
      );

      if (res.status === 200 || res.status === 201) {
        alert("Profile updated successfully!");
        navigate("/dashboard?section=heart");
      }
    } catch (error) {
      console.error("Error:", error.response?.data || error);
      alert("Error saving profile. Please try again.");
    }
  };

  const handleLogout = () => {
    navigate("/auth");
  };

  return (
    <div
      style={{
        background: "linear-gradient(135deg, #e8d9ff, #d0e7ff)",
        minHeight: "100vh",
        paddingTop: "40px",
        fontFamily: "Poppins, Inter, sans-serif",
      }}
    >
      <Container>
        <Card
          className="p-4 shadow-lg border-0 rounded-4"
          style={{
            background: "rgba(255,255,255,0.94)",
            borderRadius: "1.5rem",
            boxShadow: "0 14px 34px rgba(75, 59, 116, 0.18)",
            backdropFilter: "blur(10px)",
          }}
        >
          <div className="d-flex justify-content-between align-items-center mb-4">
            <h2
              className="fw-bold mb-0"
              style={{ color: "#4b3b74", letterSpacing: "0.5px" }}
            >
              Swap
              <span style={{ color: "#6b5bb8" }}>ToLearn</span>
            </h2>
            <Button
              variant="outline-light"
              onClick={handleLogout}
              style={{
                borderColor: "rgba(107,91,184,0.4)",
                color: "#6b5bb8",
                fontWeight: 500,
                padding: "0.35rem 1.2rem",
                borderRadius: "999px",
                backgroundColor: "rgba(255,255,255,0.6)",
                transition:
                  "background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.target.style.backgroundColor = "#e53935"; // red background
                e.target.style.color = "#ffffff"; // white text
                e.target.style.borderColor = "#e53935"; // red border
                e.target.style.transform = "translateY(-1px)";
                e.target.style.boxShadow =
                  "0 6px 16px rgba(229,57,53,0.45)";
              }}
              onMouseLeave={(e) => {
                e.target.style.backgroundColor = "rgba(255,255,255,0.6)";
                e.target.style.color = "#6b5bb8";
                e.target.style.borderColor = "rgba(107,91,184,0.4)";
                e.target.style.transform = "translateY(0)";
                e.target.style.boxShadow = "none";
              }}
            >
              Logout
            </Button>
          </div>

          <p
            className="text-center mb-4"
            style={{ color: "#6a628f", fontSize: "0.98rem" }}
          >
            Welcome to SwapToLearn! Build your learning profile and find the
            right skill swap matches.
          </p>

          {/* ✅ Profile Picture Upload */}
          <div className="text-center mb-4">
            {previewImage ? (
              <Image
                src={previewImage}
                roundedCircle
                style={{
                  width: "120px",
                  height: "120px",
                  objectFit: "cover",
                  boxShadow: "0 8px 18px rgba(90,74,140,0.4)",
                  border: "3px solid rgba(142,120,227,0.7)",
                }}
              />
            ) : (
              <div
                style={{
                  width: "120px",
                  height: "120px",
                  borderRadius: "50%",
                  background:
                    "radial-gradient(circle at 30% 30%, #f4f0ff, #d2c7ff)",
                  display: "inline-block",
                  boxShadow: "0 8px 18px rgba(90,74,140,0.25)",
                }}
              />
            )}
            <div className="mt-3">
              <Form.Control
                type="file"
                accept="image/*"
                onChange={handleProfilePictureChange}
                style={{
                  width: "60%",
                  margin: "0 auto",
                  borderRadius: "999px",
                  border: "1px solid rgba(123,111,177,0.35)",
                  fontSize: "0.9rem",
                }}
              />
            </div>
          </div>

          {/* ✅ Form */}
          <Form onSubmit={handleSubmit} encType="multipart/form-data">
            <Row className="mb-3">
              <Col md={6}>
                <Form.Group controlId="name">
                  <Form.Label style={{ color: "#4b3b74", fontWeight: 600 }}>
                    Full Name <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Enter your full name"
                    value={profileData.name}
                    onChange={(e) =>
                      setProfileData({
                        ...profileData,
                        name: e.target.value,
                      })
                    }
                    required
                    style={{
                      borderRadius: "0.7rem",
                      border: "1px solid rgba(123,111,177,0.35)",
                    }}
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group controlId="age">
                  <Form.Label style={{ color: "#4b3b74", fontWeight: 600 }}>
                    Age <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    type="number"
                    placeholder="Age"
                    value={profileData.age}
                    onChange={(e) =>
                      setProfileData({
                        ...profileData,
                        age: e.target.value,
                      })
                    }
                    required
                    style={{
                      borderRadius: "0.7rem",
                      border: "1px solid rgba(123,111,177,0.35)",
                    }}
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row className="mb-3">
              <Col md={6}>
                <Form.Group controlId="course">
                  <Form.Label style={{ color: "#4b3b74", fontWeight: 600 }}>
                    Course <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Select
                    value={profileData.course}
                    onChange={(e) =>
                      setProfileData({
                        ...profileData,
                        course: e.target.value,
                        specialization: "",
                      })
                    }
                    required
                    style={{
                      borderRadius: "0.7rem",
                      border: "1px solid rgba(123,111,177,0.35)",
                    }}
                  >
                    <option value="">Select Course</option>
                    <option value="BTech">B.Tech</option>
                    <option value="BCom">B.Com</option>
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group controlId="specialization">
                  <Form.Label style={{ color: "#4b3b74", fontWeight: 600 }}>
                    Specialization <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Select
                    value={profileData.specialization}
                    onChange={(e) =>
                      setProfileData({
                        ...profileData,
                        specialization: e.target.value,
                      })
                    }
                    disabled={!profileData.course}
                    required
                    style={{
                      borderRadius: "0.7rem",
                      border: "1px solid rgba(123,111,177,0.35)",
                    }}
                  >
                    <option value="">Select Specialization</option>
                    {profileData.course &&
                      specializationOptions[profileData.course].map(
                        (spec, i) => (
                          <option key={i} value={spec}>
                            {spec}
                          </option>
                        )
                      )}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            {/* Skills Learnt */}
            <Form.Group className="mb-4">
              <Form.Label
                className="fw-semibold"
                style={{ color: "#4b3b74" }}
              >
                Skills You’ve Learnt <span className="text-danger">*</span>
              </Form.Label>
              <div className="d-flex mb-2">
                <Form.Select
                  value={selectedLearnt}
                  onChange={(e) => setSelectedLearnt(e.target.value)}
                  style={{
                    borderRadius: "0.7rem",
                    border: "1px solid rgba(123,111,177,0.35)",
                  }}
                >
                  <option value="">Select Skill</option>
                  {skillsOptions.map((skill, i) => (
                    <option key={i} value={skill}>
                      {skill}
                    </option>
                  ))}
                </Form.Select>
                <Button
                  type="button"
                  variant="light"
                  className="ms-2"
                  onClick={() => handleAddSkill("learnt")}
                  style={{
                    borderRadius: "999px",
                    padding: "0.45rem 1.3rem",
                    border: "none",
                    background:
                      "linear-gradient(135deg, #7c6fb1 0%, #5f8edc 100%)",
                    color: "#fff",
                    fontWeight: 500,
                    boxShadow:
                      "0 4px 10px rgba(95,142,220,0.35)",
                  }}
                >
                  Add
                </Button>
              </div>

              {showCustomLearnt && (
                <div className="d-flex mt-2">
                  <Form.Control
                    type="text"
                    placeholder="Enter your skill"
                    value={customLearnt}
                    onChange={(e) => setCustomLearnt(e.target.value)}
                    style={{
                      borderRadius: "0.7rem",
                      border: "1px solid rgba(123,111,177,0.35)",
                    }}
                  />
                  <Button
                    variant="outline-light"
                    className="ms-2"
                    onClick={() => handleAddCustomSkill("learnt")}
                    style={{
                      borderRadius: "999px",
                      border: "1px solid rgba(123,111,177,0.6)",
                      color: "#6b5bb8",
                      backgroundColor: "rgba(255,255,255,0.85)",
                      fontWeight: 500,
                    }}
                  >
                    Add
                  </Button>
                </div>
              )}

              <div className="mt-2">
                {profileData.skillsLearnt.map((skill, i) => (
                  <Badge
                    key={i}
                    bg=""
                    text="dark"
                    className="me-2 mb-2 p-2"
                    style={{
                      borderRadius: "20px",
                      fontSize: "0.9rem",
                      background:
                        "linear-gradient(135deg, #dcd2ff, #c9e0ff)",
                      color: "#3f345f",
                    }}
                  >
                    {skill}{" "}
                    <span
                      style={{ cursor: "pointer", marginLeft: "6px" }}
                      onClick={() => handleRemoveSkill("learnt", skill)}
                    >
                      ×
                    </span>
                  </Badge>
                ))}
              </div>

              {/* Upload Certificate */}
              <Form.Group className="mt-3">
                <Form.Label style={{ color: "#4b3b74", fontWeight: 500 }}>
                  Upload Certificate (PDF, less than 25 MB)
                </Form.Label>
                <Form.Control
                  type="file"
                  name="document"
                  accept=".pdf"
                  onChange={(e) =>
                    setProfileData({
                      ...profileData,
                      document: e.target.files[0],
                    })
                  }
                  style={{
                    borderRadius: "0.7rem",
                    border: "1px solid rgba(123,111,177,0.35)",
                  }}
                />
              </Form.Group>
            </Form.Group>

            {/* Skills to Learn */}
            <Form.Group className="mb-4">
              <Form.Label
                className="fw-semibold"
                style={{ color: "#4b3b74" }}
              >
                Skills You Want to Learn{" "}
                <span className="text-danger">*</span>
              </Form.Label>
              <div className="d-flex mb-2">
                <Form.Select
                  value={selectedToLearn}
                  onChange={(e) => setSelectedToLearn(e.target.value)}
                  style={{
                    borderRadius: "0.7rem",
                    border: "1px solid rgba(123,111,177,0.35)",
                  }}
                >
                  <option value="">Select Skill</option>
                  {skillsOptions.map((skill, i) => (
                    <option key={i} value={skill}>
                      {skill}
                    </option>
                  ))}
                </Form.Select>
                <Button
                  type="button"
                  variant="light"
                  className="ms-2"
                  onClick={() => handleAddSkill("toLearn")}
                  style={{
                    borderRadius: "999px",
                    padding: "0.45rem 1.3rem",
                    border: "none",
                    background:
                      "linear-gradient(135deg, #7c6fb1 0%, #5f8edc 100%)",
                    color: "#fff",
                    fontWeight: 500,
                    boxShadow:
                      "0 4px 10px rgba(95,142,220,0.35)",
                  }}
                >
                  Add
                </Button>
              </div>

              {showCustomToLearn && (
                <div className="d-flex mt-2">
                  <Form.Control
                    type="text"
                    placeholder="Enter custom skill"
                    value={customToLearn}
                    onChange={(e) => setCustomToLearn(e.target.value)}
                    style={{
                      borderRadius: "0.7rem",
                      border: "1px solid rgba(123,111,177,0.35)",
                    }}
                  />
                  <Button
                    variant="outline-light"
                    className="ms-2"
                    onClick={() => handleAddCustomSkill("toLearn")}
                    style={{
                      borderRadius: "999px",
                      border: "1px solid rgba(123,111,177,0.6)",
                      color: "#6b5bb8",
                      backgroundColor: "rgba(255,255,255,0.85)",
                      fontWeight: 500,
                    }}
                  >
                    Add
                  </Button>
                </div>
              )}

              <div className="mt-2">
                {profileData.skillsToLearn.map((skill, i) => (
                  <Badge
                    key={i}
                    bg=""
                    className="me-2 mb-2 p-2"
                    style={{
                      borderRadius: "20px",
                      fontSize: "0.9rem",
                      background:
                        "linear-gradient(135deg, #d0f4ff, #dceaff)",
                      color: "#154360",
                    }}
                  >
                    {skill}{" "}
                    <span
                      style={{ cursor: "pointer", marginLeft: "6px" }}
                      onClick={() => handleRemoveSkill("toLearn", skill)}
                    >
                      ×
                    </span>
                  </Badge>
                ))}
              </div>
            </Form.Group>

            {/* About */}
            <Form.Group className="mb-4">
              <Form.Label
                className="fw-semibold"
                style={{ color: "#4b3b74" }}
              >
                About You <span className="text-danger">*</span>
              </Form.Label>
              <Form.Control
                as="textarea"
                rows={4}
                placeholder="Write a short description about yourself..."
                value={profileData.about}
                onChange={(e) =>
                  setProfileData({
                    ...profileData,
                    about: e.target.value,
                  })
                }
                required
                style={{
                  borderRadius: "0.9rem",
                  border: "1px solid rgba(123,111,177,0.35)",
                }}
              />
            </Form.Group>

            <Button
              type="submit"
              variant="light"
              className="w-100 py-2 fw-semibold"
              style={{
                borderRadius: "999px",
                background:
                  "linear-gradient(135deg, #7c6fb1 0%, #5f8edc 100%)",
                color: "#ffffff",
                border: "none",
                fontSize: "1rem",
                boxShadow: "0 8px 18px rgba(95,142,220,0.4)",
                transition:
                  "transform 0.15s ease, box-shadow 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.target.style.transform = "translateY(-1px)";
                e.target.style.boxShadow =
                  "0 10px 22px rgba(95,142,220,0.5)";
              }}
              onMouseLeave={(e) => {
                e.target.style.transform = "translateY(0)";
                e.target.style.boxShadow =
                  "0 8px 18px rgba(95,142,220,0.4)";
              }}
            >
              Save Profile
            </Button>
          </Form>

          <div className="text-center mt-5">
            <h5
              className="fw-bold"
              style={{ color: "#4b3b74", letterSpacing: "0.4px" }}
            >
              Matching Profiles
            </h5>
            <p className="text-muted" style={{ fontSize: "0.92rem" }}>
              Once your profile is saved, we’ll start finding learners who
              match your skills and interests.
            </p>
          </div>
        </Card>
      </Container>
    </div>
  );
};

export default Profile;
