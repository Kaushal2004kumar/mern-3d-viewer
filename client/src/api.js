
export const API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");
async function request(path, options) {
  const response = await fetch(API + path, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}

const json = (method, body) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

// Upload model
export const uploadModel = async (file) => {
  const body = new FormData();
  body.append("model", file);

  const data = await request("/api/models", {
    method: "POST",
    body,
  });

  if (!data.url) {
    throw new Error("Server did not return a file URL");
  }

  return { url: new URL(data.url, API).pathname };
};

// Get saved settings
export const getSettings = async () => {
  const data = await request("/api/models/settings");
  return data.settings || [];
};

// Save settings
export const saveSettings = async (settings) => {
  const data = await request(
    "/api/models/settings",
    json("POST", settings)
  );

  return data.setting;
};

// Update settings (backend PATCH route still needs to be added)
export const updateSettings = async (id, changes) => {
  const data = await request(
    `/api/models/settings/${id}`,
    json("PATCH", changes)
  );

  return data.setting;
};
