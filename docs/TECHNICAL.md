# 3D Product Viewer: Technical Document

## 1. Architecture
```mermaid
flowchart LR
  U[User] --> R[React UI]
  R --> T[Three.js viewer]
  R -->|REST| E[Express API]
  E --> M[(MongoDB settings)]
  E --> D[(uploads folder)]
  D -->|model URL| T
```

## 2. Tech stack
- React 18 and Vite for the UI
- Three.js with OrbitControls and GLTFLoader for rendering
- Node.js, Express and Multer for the API and uploads
- MongoDB with Mongoose for saved settings

## 3. API
| Method | Path | Input | Result |
|---|---|---|---|
| POST | /api/models | multipart field "model" (.glb/.gltf, max 50 MB) | 201 `{ url, name }` |
| POST | /api/settings | `{ backgroundColor, wireframe, modelUrl }` | 201 saved document |
| GET | /api/settings | none | latest 20 documents |

The server adds createdAt as the timestamp. Errors return `{ message }` with 400, 413 or 500.

## 4. Important decisions
- Three.js code lives in viewer.js, separate from the React UI, so setup and cleanup are in one place.
- A chosen model is displayed from the local file first, then uploaded, so viewing works if the API is down.
- Models are centred and scaled to a standard size so any file fits the camera.
- Files get random names, and type and size are limited.

## 5. Folder structure
    client/src    App.jsx (UI), viewer.js (Three.js), api.js (requests)
    server        server.js, config/, models/, routes/, uploads/
    docs          this document

## 6. Deployment
1. Database: create a MongoDB Atlas cluster, a user and network access, then copy the connection string.
2. API (Render web service): root `server`, build `npm install`, start `npm start`. Set MONGO_URI and CLIENT_URL (the frontend address, no trailing slash).
3. Frontend (Vercel or Netlify): root `client`, build `npm run build`, output `dist`. Set VITE_API_URL to the API address.

## 7. Limitations
- Local uploads on hosts without a persistent disk are lost on restart or redeploy. Use a persistent disk or S3.
- No authentication or rate limiting.
- .gltf files must be self-contained. Draco, Meshopt and KTX2 need extra decoders.
