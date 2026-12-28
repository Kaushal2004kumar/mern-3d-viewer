
import "dotenv/config";
import dns from "node:dns";
import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import modelRoutes, { uploadDir } from "./routes/models.js";
import settingRoutes from "./routes/settings.js";

// Use Google DNS to look up the Atlas address
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const app = express();

// Allow local development and any explicitly configured deployed frontend origins.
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

// Health check
app.get("/", (req, res) => {
  res.send("Backend is running");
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
