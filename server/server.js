
import "dotenv/config";
import dns from "node:dns";
import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";

import connectDB from "./config/db.js";
import modelRoutes, { uploadDir } from "./routes/models.js";
import settingRoutes from "./routes/settings.js";

// Use Google DNS to look up the Atlas address
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Allow local development and deployed frontend origins.
const clientOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({ origin: clientOrigins }));

app.use(express.json());

// API routes
app.use("/api/models", modelRoutes);
app.use("/api/settings", settingRoutes);

// Serve uploaded GLB/GLTF files
app.use("/uploads", express.static(uploadDir));

// Serve React frontend build from public folder
app.use(express.static(path.join(__dirname, "public")));

// Health check
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// React frontend fallback
app.use((req, res, next) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) {
    return next();
  }

  res.sendFile(path.join(__dirname, "public", "index.html"), (error) => {
    if (error) next(error);
  });
});

// Global error handler
app.use((error, req, res, next) => {
  const status =
    error.status ||
    (error.code === "LIMIT_FILE_SIZE" ? 413 : 500);

  if (status === 500) {
    console.error(error);
  }

  res.status(status).json({
    message: status === 500 ? "Server error" : error.message,
  });
});

// Start server
const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  });
