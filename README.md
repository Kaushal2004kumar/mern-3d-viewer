# 3D Product Viewer (MERN + Three.js)

## Run locally
Needs Node 18+ and MongoDB (local or Atlas).

    cd server && cp .env.example .env && npm install && npm run dev
    cd client && cp .env.example .env && npm install && npm run dev

Technical document: docs/TECHNICAL.md

## Deploy

Deploy the `server` directory as a Node service and the `client` directory as a static Vite site.

### Backend environment

Configure these values in the backend host's environment settings (do not commit secrets):

- `MONGO_URI`: MongoDB Atlas connection string. Create a new database user/password if credentials were ever committed or shared, and allow the backend host in Atlas Network Access.
- `CLIENT_URL`: exact public frontend origin, including `https://` and no trailing slash. Multiple origins can be comma separated.
- `UPLOAD_DIR`: optional path on a persistent mounted disk. For Render, mount a disk and set this to its mount path plus `/uploads` (for example `/var/data/uploads`). Without persistent storage, uploaded models can disappear when the service restarts or redeploys.
- `PORT`: leave unset when the host supplies it automatically.

### Frontend environment

Set `VITE_API_URL` to the backend's public base URL (for example `https://your-backend.example.com`) in the frontend build environment, then build/deploy the client. Vite embeds this value during `npm run build`, so changing it requires a new build.

### Build and start commands

- Backend root: `server`; install: `npm install`; start: `npm start`.
- Frontend root: `client`; install: `npm install`; build: `npm run build`; publish the `dist` directory.

After deployment, opening the backend URL should show `Backend is running`. Then verify the frontend can list/save settings and upload/reload a model. If uploads fail, check that the configured persistent disk is mounted and writable.
