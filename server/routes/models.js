
import { Router } from "express";
import multer from "multer";
import path from "path";
import { randomUUID } from "crypto";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import fs from "node:fs";
import Setting from "../models/setting.js";

// ==========================================
// UPLOAD DIRECTORY
// ==========================================

export const uploadDir = process.env.UPLOAD_DIR || fileURLToPath(
  new URL("../uploads", import.meta.url)
);
fs.mkdirSync(uploadDir, { recursive: true });

// ==========================================
// MULTER CONFIGURATION
// ==========================================

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,

    // Never trust the original file name
    filename: (req, file, cb) => {
      cb(
        null,
        randomUUID() +
        path.extname(file.originalname).toLowerCase()
      );
    },
  }),

  limits: {
    fileSize: 50 * 1024 * 1024,
  },

  fileFilter: (req, file, cb) => {
    if (/\.(glb|gltf)$/i.test(file.originalname)) {
      return cb(null, true);
    }

    cb(
      Object.assign(
        new Error("Only .glb and .gltf files are allowed"),
        { status: 400 }
      )
    );
  },
});

const router = Router();

// ==========================================
// UPLOAD 3D MODEL
// ==========================================

router.post("/", upload.single("model"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      message: "No file received",
    });
  }

  res.status(201).json({
    url: `/uploads/${req.file.filename}`,
    name: req.file.originalname,
  });
});

// ==========================================
// GET ALL SAVED VIEWER SETTINGS
// ==========================================

router.get("/settings", async (req, res, next) => {
  try {
    const settings = await Setting.find().sort({
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      settings,
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// SAVE NEW VIEWER SETTINGS
// ==========================================

router.post("/settings", async (req, res, next) => {
  try {
    const {
      backgroundColor,
      wireframe,
      modelUrl,
    } = req.body;

    if (
      typeof backgroundColor !== "string" ||
      typeof wireframe !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid viewer settings",
      });
    }

    const setting = await Setting.create({
      backgroundColor,
      wireframe,
      modelUrl: modelUrl || "",
    });

    res.status(201).json({
      success: true,
      message: "Settings saved successfully",
      setting,
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// UPDATE SELECTED VIEWER SETTINGS
// ==========================================

router.patch("/settings/:id", async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid setting ID",
      });
    }

    const allowedFields = [
      "backgroundColor",
      "wireframe",
      "modelUrl",
    ];

    const changes = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        changes[field] = req.body[field];
      }
    }

    if (
      ("backgroundColor" in changes &&
        typeof changes.backgroundColor !== "string") ||
      ("wireframe" in changes &&
        typeof changes.wireframe !== "boolean") ||
      ("modelUrl" in changes &&
        typeof changes.modelUrl !== "string")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid settings data",
      });
    }

    if (Object.keys(changes).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid changes provided",
      });
    }

    const setting = await Setting.findByIdAndUpdate(
      id,
      { $set: changes },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!setting) {
      return res.status(404).json({
        success: false,
        message: "Setting not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Settings updated successfully",
      setting,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
