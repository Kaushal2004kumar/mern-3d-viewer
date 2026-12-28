
import { Router } from "express";
import Setting from "../models/setting.js";

const router = Router();

// Save or update settings
router.post("/", async (req, res, next) => {
  try {
    const { backgroundColor, wireframe, modelUrl } = req.body;

    if (
      typeof backgroundColor !== "string" ||
      typeof wireframe !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid settings data",
      });
    }

    const setting = await Setting.findOneAndUpdate(
      {},
      {
        $set: {
          backgroundColor,
          wireframe,
          modelUrl: modelUrl || "",
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );

    res.json({
      success: true,
      message: "Settings saved",
      setting,
    });
  } catch (error) {
    next(error);
  }
});

// Fetch settings
router.get("/", async (req, res, next) => {
  try {
    const setting = await Setting.findOne();

    res.json({
      success: true,
      setting,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
