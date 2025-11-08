import mongoose from "mongoose";

const profileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true }, // ✅ name displayed in SkillSwap
    age: { type: String },
    about: { type: String }, // ✅ bio/description
    education: { type: String },
    degree: { type: String },
    yearCompleted: { type: String },
    skillsHave: [{ type: String }], // ✅ skills they know
    skillsWant: [{ type: String }], // ✅ skills they want to learn
    document: { type: String }, // ✅ PDF certificate
    profilePhoto: { type: String }, // ✅ profile picture (JPG/PNG)
  },
  { timestamps: true }
);

const Profile = mongoose.model("Profile", profileSchema);
export default Profile;
