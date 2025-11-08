import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { Form, Button, Container, Row, Col, Badge, Card, Image } from "react-bootstrap";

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
    "React", "Node.js", "Python", "Java", "C++", "UI/UX Design",
    "Machine Learning", "Public Speaking", "Leadership", "SQL",
    "Photography", "Video Editing", "Cybersecurity", "HTML/CSS",
    "Data Analysis", "Networking", "Other"
  ];

  const specializationOptions = {
    BTech: [
      "Computer Science", "Information Technology", "Electronics",
      "Mechanical", "Civil", "Electrical"
    ],
    BCom: [
      "Accounting", "Finance", "Marketing",
      "Business Analytics", "Economics"
    ]
  };

  // ✅ Auto-load saved data from backend when Edit Profile is opened
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const userId = localStorage.getItem("userId");
        if (!userId) return;

        const res = await axios.get(`http://localhost:5000/api/profile/${userId}`);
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
      } else if (selectedLearnt && !profileData.skillsLearnt.includes(selectedLearnt)) {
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
      } else if (selectedToLearn && !profileData.skillsToLearn.includes(selectedToLearn)) {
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
      formDataToSend.append("skillsHave", profileData.skillsLearnt.join(","));
      formDataToSend.append("skillsWant", profileData.skillsToLearn.join(","));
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

      const res = await axios.post("http://localhost:5000/api/profile", formDataToSend, {
        headers: { "Content-Type": "multipart/form-data" },
      });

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
        background: "linear-gradient(135deg, #cbe7ff, #f0f7ff)",
        minHeight: "100vh",
        paddingTop: "40px",
      }}
    >
      <Container>
        <Card className="p-4 shadow-lg border-0 rounded-4" style={{ backgroundColor: "white" }}>
          <div className="d-flex justify-content-between align-items-center mb-4">
            <h2 className="fw-bold text-primary mb-0">
              Swap<span style={{ color: "#007bff" }}>ToLearn</span>
            </h2>
            <Button variant="outline-danger" onClick={handleLogout}>
              Logout
            </Button>
          </div>

          <p className="text-secondary text-center mb-4">
            Welcome to SwapToLearn! Build your learning profile and find skill swap matches.
          </p>

          {/* ✅ Profile Picture Upload */}
          <div className="text-center mb-4">
            {previewImage ? (
              <Image
                src={previewImage}
                roundedCircle
                style={{ width: "120px", height: "120px", objectFit: "cover" }}
              />
            ) : (
              <div
                style={{
                  width: "120px",
                  height: "120px",
                  borderRadius: "50%",
                  backgroundColor: "#e0e0e0",
                  display: "inline-block",
                }}
              />
            )}
            <div className="mt-3">
              <Form.Control
                type="file"
                accept="image/*"
                onChange={handleProfilePictureChange}
                style={{ width: "60%", margin: "0 auto" }}
              />
            </div>
          </div>

          {/* ✅ Form */}
          <Form onSubmit={handleSubmit} encType="multipart/form-data">
            <Row className="mb-3">
              <Col md={6}>
                <Form.Group controlId="name">
                  <Form.Label>
                    Full Name <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Enter your full name"
                    value={profileData.name}
                    onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group controlId="age">
                  <Form.Label>
                    Age <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    type="number"
                    placeholder="Age"
                    value={profileData.age}
                    onChange={(e) => setProfileData({ ...profileData, age: e.target.value })}
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row className="mb-3">
              <Col md={6}>
                <Form.Group controlId="course">
                  <Form.Label>
                    Course <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Select
                    value={profileData.course}
                    onChange={(e) =>
                      setProfileData({ ...profileData, course: e.target.value, specialization: "" })
                    }
                    required
                  >
                    <option value="">Select Course</option>
                    <option value="BTech">B.Tech</option>
                    <option value="BCom">B.Com</option>
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group controlId="specialization">
                  <Form.Label>
                    Specialization <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Select
                    value={profileData.specialization}
                    onChange={(e) =>
                      setProfileData({ ...profileData, specialization: e.target.value })
                    }
                    disabled={!profileData.course}
                    required
                  >
                    <option value="">Select Specialization</option>
                    {profileData.course &&
                      specializationOptions[profileData.course].map((spec, i) => (
                        <option key={i} value={spec}>
                          {spec}
                        </option>
                      ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            {/* Skills Learnt */}
            <Form.Group className="mb-4">
              <Form.Label className="fw-semibold text-primary">
                Skills You’ve Learnt <span className="text-danger">*</span>
              </Form.Label>
              <div className="d-flex mb-2">
                <Form.Select value={selectedLearnt} onChange={(e) => setSelectedLearnt(e.target.value)}>
                  <option value="">Select Skill</option>
                  {skillsOptions.map((skill, i) => (
                    <option key={i} value={skill}>
                      {skill}
                    </option>
                  ))}
                </Form.Select>
                <Button
                  type="button"
                  variant="primary"
                  className="ms-2"
                  onClick={() => handleAddSkill("learnt")}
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
                  />
                  <Button
                    variant="outline-primary"
                    className="ms-2"
                    onClick={() => handleAddCustomSkill("learnt")}
                  >
                    Add
                  </Button>
                </div>
              )}

              <div>
                {profileData.skillsLearnt.map((skill, i) => (
                  <Badge
                    key={i}
                    bg="info"
                    text="dark"
                    className="me-2 mb-2 p-2"
                    style={{ borderRadius: "20px", fontSize: "0.9rem" }}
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
                <Form.Label>Upload Certificate (PDF, less than 25 MB)</Form.Label>
                <Form.Control
                  type="file"
                  name="document"
                  accept=".pdf"
                  onChange={(e) =>
                    setProfileData({ ...profileData, document: e.target.files[0] })
                  }
                />
              </Form.Group>
            </Form.Group>

            {/* Skills to Learn */}
            <Form.Group className="mb-4">
              <Form.Label className="fw-semibold text-primary">
                Skills You Want to Learn <span className="text-danger">*</span>
              </Form.Label>
              <div className="d-flex mb-2">
                <Form.Select value={selectedToLearn} onChange={(e) => setSelectedToLearn(e.target.value)}>
                  <option value="">Select Skill</option>
                  {skillsOptions.map((skill, i) => (
                    <option key={i} value={skill}>
                      {skill}
                    </option>
                  ))}
                </Form.Select>
                <Button
                  type="button"
                  variant="success"
                  className="ms-2"
                  onClick={() => handleAddSkill("toLearn")}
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
                  />
                  <Button
                    variant="outline-success"
                    className="ms-2"
                    onClick={() => handleAddCustomSkill("toLearn")}
                  >
                    Add
                  </Button>
                </div>
              )}

              <div>
                {profileData.skillsToLearn.map((skill, i) => (
                  <Badge
                    key={i}
                    bg="success"
                    className="me-2 mb-2 p-2"
                    style={{ borderRadius: "20px", fontSize: "0.9rem" }}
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
              <Form.Label className="fw-semibold text-primary">
                About You <span className="text-danger">*</span>
              </Form.Label>
              <Form.Control
                as="textarea"
                rows={4}
                placeholder="Write a short description about yourself..."
                value={profileData.about}
                onChange={(e) => setProfileData({ ...profileData, about: e.target.value })}
                required
              />
            </Form.Group>

            <Button type="submit" variant="primary" className="w-100 py-2 fw-semibold">
              Save Profile
            </Button>
          </Form>

          <div className="text-center mt-5">
            <h5 className="fw-bold text-primary">Matching Profiles</h5>
            <p className="text-muted">
              Once your profile is saved, we’ll show matches based on your skills.
            </p>
          </div>
        </Card>
      </Container>
    </div>
  );
};

export default Profile;
