import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    liker: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    liked: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    isMutual: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Match = mongoose.model("Match", matchSchema);
export default Match;
