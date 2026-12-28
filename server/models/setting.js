import mongoose from "mongoose";

const settingSchema = new mongoose.Schema(
  {
    backgroundColor: {
      type: String,
      required: true,
    },
    wireframe: {
      type: Boolean,
      required: true,
    },
    modelUrl: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

const Setting =
  mongoose.models.Setting ||
  mongoose.model("Setting", settingSchema);

export default Setting;