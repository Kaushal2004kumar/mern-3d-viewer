
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { createViewer } from "./viewer";
import {
  API,
  uploadModel,
  getSettings,
  saveSettings,
  updateSettings,
} from "./api";

// Sample car made from simple shapes
function makeCar() {
  const car = new THREE.Group();

  const add = (geometry, color, x, y, z) => {
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.4,
        metalness: 0.3,
      })
    );

    mesh.position.set(x, y, z);
    car.add(mesh);
    return mesh;
  };

  add(new THREE.BoxGeometry(3, 0.55, 1.4), "#c81e1e", 0, 0.6, 0);
  add(new THREE.BoxGeometry(1.6, 0.55, 1.3), "#c81e1e", -0.2, 1.15, 0);
  add(new THREE.BoxGeometry(1.4, 0.38, 1.32), "#8ec5e8", -0.2, 1.17, 0);

  [-1, 1].forEach((x) =>
    [-0.72, 0.72].forEach((z) => {
      add(
        new THREE.CylinderGeometry(0.36, 0.36, 0.25, 32),
        "#111111",
        x,
        0.36,
        z
      ).rotation.x = Math.PI / 2;

      add(
        new THREE.CylinderGeometry(0.17, 0.17, 0.27, 24),
        "#cccccc",
        x,
        0.36,
        z
      ).rotation.x = Math.PI / 2;
    })
  );

  [-0.45, 0.45].forEach((z) =>
    add(
      new THREE.BoxGeometry(0.05, 0.15, 0.3),
      "#fff3b0",
      1.52,
      0.65,
      z
    )
  );

  return car;
}

export default function App() {
  const stage = useRef(null);
  const viewer = useRef(null);

  const [status, setStatus] = useState("Showing a sample car");
  const [wireframe, setWireframe] = useState(false);
  const [env, setEnv] = useState(false);
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState("Feature");
  const [color, setColor] = useState("#e8eef2");
  const [modelUrl, setModelUrl] = useState("");
  const [saved, setSaved] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  // Resolve saved model URLs for local and AWS deployment
  const resolveModelUrl = (url) => {
    const normalizedUrl = url.replace(
      /^http:\/\/localhost:5000/i,
      window.location.origin
    );

    return new URL(normalizedUrl, window.location.origin).href;
  };

  // Clear toast automatically
  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => setToast(null), 4000);

    return () => clearTimeout(timer);
  }, [toast]);

  const notify = (ok, text) => {
    setToast({ ok, text });
  };

  // Initialize Three.js viewer
  useEffect(() => {
    const current = createViewer(stage.current);
    viewer.current = current;

    let active = true;

    new GLTFExporter()
      .parseAsync(makeCar(), { binary: true })
      .then((data) => {
        if (active) {
          current.loadModel(new Blob([data]));
        }
      })
      .catch(() => {
        if (active) {
          setStatus("Could not show the sample car");
        }
      });

    return () => {
      active = false;
      current.dispose();
      viewer.current = null;
    };
  }, []);

  // Fetch saved settings from MongoDB
  // Important: This does not automatically restore a model.
  const refresh = async () => {
    try {
      const data = await getSettings();

      setSaved(data);

      return data;
    } catch (error) {
      setStatus(`Settings: ${error.message}`);
      throw error;
    }
  };

  // Only fetch the saved settings list after page loads
  useEffect(() => {
    refresh().catch(() => {});
  }, []);

  // Enable or disable hotspot selection
  useEffect(() => {
    if (!viewer.current) return;

    viewer.current.setPicker(
      adding ? () => note.trim() || "Hotspot" : null
    );
  }, [adding, note]);

  // Change background color
  const changeColor = (value) => {
    setColor(value);
    viewer.current?.setBackground(value);
  };

  // Change wireframe mode
  const changeWireframe = (on) => {
    setWireframe(on);
    viewer.current?.setWireframe(on);
  };

  // Upload and display a 3D model
  const openModel = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";

    if (!file) return;

    setStatus(`Loading ${file.name}…`);
    setModelUrl("");

    try {
      await viewer.current.loadModel(file);
    } catch (error) {
      notify(false, `Could not load ${file.name}`);
      setStatus(`Could not load ${file.name}`);
      return;
    }

    try {
      const { url } = await uploadModel(file);

      setModelUrl(url);
      setStatus(`Uploaded ${file.name}: ${API}${url}`);

      notify(true, "Model uploaded successfully!");
    } catch (error) {
      setStatus(`Shown locally, upload failed: ${error.message}`);
      notify(false, `Model upload failed: ${error.message}`);
    }
  };

  // Save new settings in MongoDB
  const save = async () => {
    setBusy(true);

    try {
      const item = await saveSettings({
        backgroundColor: color,
        wireframe,
        modelUrl,
      });

      await refresh();

      setSelectedId(item._id);

      notify(true, "Settings saved successfully in MongoDB!");
    } catch (error) {
      notify(false, `Settings not saved: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  // Update selected settings
  const update = async () => {
    const item = saved.find((s) => s._id === selectedId);

    if (!item) {
      return notify(false, "Choose a saved setting first");
    }

    const changes = {};

    if (color !== item.backgroundColor) {
      changes.backgroundColor = color;
    }

    if (wireframe !== item.wireframe) {
      changes.wireframe = wireframe;
    }

    if (modelUrl && modelUrl !== item.modelUrl) {
      changes.modelUrl = modelUrl;
    }

    if (!Object.keys(changes).length) {
      return notify(false, "No changes to update");
    }

    setBusy(true);

    try {
      await updateSettings(item._id, changes);

      await refresh();

      notify(true, "Settings updated successfully in MongoDB!");
    } catch (error) {
      notify(false, `Update failed: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  // Apply a setting selected from the dropdown
  const apply = async (id) => {
    const item = saved.find((s) => s._id === id);

    if (!item) return;

    setSelectedId(id);

    changeColor(item.backgroundColor);
    changeWireframe(item.wireframe);

    if (!item.modelUrl) {
      setModelUrl("");
      setStatus("Settings applied");
      return;
    }

    try {
      const resolvedUrl = resolveModelUrl(item.modelUrl);

      await viewer.current.loadModelUrl(resolvedUrl);

      setModelUrl(item.modelUrl);
      setStatus("Settings and model restored");
      notify(true, "Selected settings applied successfully!");
    } catch (error) {
      setStatus(
        `Settings applied, but model could not be loaded: ${error.message}`
      );

      notify(false, "Could not load the saved model");
    }
  };

  // MANUAL RESTORE BUTTON
  const restoreSettings = async () => {
    if (!viewer.current) {
      return notify(false, "3D viewer is not ready yet");
    }

    setBusy(true);
    setStatus("Restoring saved settings...");

    try {
      // Fetch saved settings from MongoDB
      const data = await getSettings();

      setSaved(data);

      if (!data.length) {
        setStatus("No saved settings found");
        notify(false, "No saved settings found");
        return;
      }

      // Find selected setting or latest setting
      const item = selectedId
        ? data.find((s) => s._id === selectedId)
        : data[0];

      if (!item) {
        setStatus("Selected saved setting not found");
        notify(false, "Selected setting not found");
        return;
      }

      // Restore background and wireframe
      setSelectedId(item._id);
      setColor(item.backgroundColor);
      setWireframe(item.wireframe);

      viewer.current.setBackground(item.backgroundColor);
      viewer.current.setWireframe(item.wireframe);

      // Restore uploaded model
      if (item.modelUrl) {
        setStatus("Loading saved 3D model...");

        const resolvedUrl = resolveModelUrl(item.modelUrl);

        await viewer.current.loadModelUrl(resolvedUrl);

        setModelUrl(item.modelUrl);
      } else {
        setModelUrl("");
      }

      setStatus("Saved settings and model restored successfully!");

      notify(true, "Settings restored successfully!");
    } catch (error) {
      console.error("Restore settings error:", error);

      setStatus(`Restore failed: ${error.message}`);
      notify(false, `Restore failed: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  // Upload texture or HDRI
  const upload = (load, after) => async (e) => {
    const file = e.target.files[0];
    e.target.value = "";

    if (!file) return;

    setStatus(`Loading ${file.name}…`);

    try {
      await load(file);

      after?.();

      setStatus(`Loaded ${file.name}`);
    } catch (error) {
      console.error(error);

      setStatus(`Could not load ${file.name}`);
      notify(false, `Could not load ${file.name}`);
    }
  };

  return (
    <div className="app">
      <aside className="panel">
        <h1>3D Car Viewer</h1>

        <p className="status" role="status">
          {status}
        </p>

        {/* Model upload */}
        <label>
          Upload model (.glb or self-contained .gltf)

          <input
            type="file"
            accept=".glb,.gltf"
            onChange={openModel}
          />
        </label>

        {/* Background color */}
        <label className="row">
          Background color

          <input
            type="color"
            value={color}
            onChange={(e) => changeColor(e.target.value)}
          />
        </label>

        {/* Wireframe */}
        <label className="row">
          Wireframe mode

          <input
            type="checkbox"
            checked={wireframe}
            onChange={(e) => changeWireframe(e.target.checked)}
          />
        </label>

        {/* MongoDB actions */}
        <button onClick={save} disabled={busy}>
          Save as new
        </button>

        <button
          onClick={update}
          disabled={busy || !selectedId}
        >
          Update selected
        </button>

        {/* Manual restore */}
        <button onClick={restoreSettings} disabled={busy}>
          {busy ? "Restoring..." : "Restore saved settings"}
        </button>

        {/* Saved settings dropdown */}
        <label>
          Saved settings

          <select
            value={selectedId}
            onChange={(e) => apply(e.target.value)}
            disabled={busy}
          >
            <option value="" disabled>
              Choose to apply…
            </option>

            {saved.map((s) => (
              <option key={s._id} value={s._id}>
                {new Date(s.createdAt).toLocaleString()} ·{" "}
                {s.backgroundColor}
              </option>
            ))}
          </select>
        </label>

        <hr />

        {/* Material color */}
        <label className="row">
          Material color

          <input
            type="color"
            defaultValue="#c81e1e"
            onChange={(e) =>
              viewer.current.setColor(e.target.value)
            }
          />
        </label>

        {/* Texture upload */}
        <label>
          Texture image

          <input
            type="file"
            accept="image/*"
            onChange={upload((f) => viewer.current.setTexture(f))}
          />
        </label>

        <button onClick={() => viewer.current.resetMaterials()}>
          Reset materials
        </button>

        {/* Environment lighting */}
        <label className="row">
          Environment lighting

          <input
            type="checkbox"
            checked={env}
            onChange={(e) => {
              setEnv(e.target.checked);
              viewer.current.setStudio(e.target.checked);
            }}
          />
        </label>

        {/* Custom HDRI */}
        <label>
          Custom HDRI (.hdr)

          <input
            type="file"
            accept=".hdr"
            onChange={upload(
              (f) => viewer.current.loadHdri(f),
              () => setEnv(true)
            )}
          />
        </label>

        {/* Hotspots */}
        <label>
          Hotspot text

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        <button
          onClick={() => setAdding(!adding)}
          aria-pressed={adding}
        >
          {adding
            ? "Done: stop adding"
            : "Add hotspots (click model)"}
        </button>

        <button onClick={() => viewer.current.clearHotspots()}>
          Clear hotspots
        </button>
      </aside>

      {/* Three.js viewer */}
      <main className="stage" ref={stage} />

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          style={{
            position: "fixed",
            top: 16,
            right: 16,
            zIndex: 100,
            padding: "12px 18px",
            borderRadius: 10,
            color: "#fff",
            background: toast.ok ? "#15803d" : "#b91c1c",
            boxShadow: "0 8px 24px rgba(0,0,0,0.3)",
          }}
        >
          {toast.ok ? "✅" : "❌"} {toast.text}
        </div>
      )}
    </div>
  );
}
