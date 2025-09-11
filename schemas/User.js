import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
    },
    bid: {
      type: String,
      required: true,
    },
    password: {
      type: String,
      require: true,
    },
    imageURL: {
      type: String,
    },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
