import { useState } from "react";
import { getUserForm, createUser, updateUser, deleteUser } from "../../api";

const CATEGORIES = ["Technological", "Social", "Natural"];
const EMPTY = { name: "", role: "", area: "", process: "", categories: [] };

function errorText(err) {
  const raw = String(err?.message || err);
  try {
    const d = JSON.parse(raw.slice(raw.indexOf("{"))).detail;
    if (Array.isArray(d)) return d.map((x) => x.msg).join("; ");
    return typeof d === "string" ? d : raw;
  } catch {
    return raw;
  }
}

export default function UserAdminBar({ users, selected, onChanged }) {
  const [mode, setMode] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const close = () => {
    setMode(null);
    setError("");
  };

  async function openEdit() {
    setError("");
    try {
      const d = await getUserForm(selected);
      setForm({
        name: d.name,
        role: d.role,
        area: d.area,
        process: d.process,
        categories: d.categories,
      });
      setMode("edit");
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = {
      name: form.name,
      role: form.role,
      categories: form.categories,
      area: form.area.trim() || null,
      process: form.process.trim() || null,
    };
    try {
      if (mode === "create") onChanged((await createUser(body)).code);
      else {
        await updateUser(selected, body);
        onChanged(selected);
      }
      close();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`¿Eliminar el perfil ${selected}? Esta acción no se puede deshacer.`)) return;
    setError("");
    try {
      await deleteUser(selected);
      onChanged(null);
    } catch (e) {
      setError(errorText(e));
    }
  }

  const toggle = (c) =>
    set(
      "categories",
      form.categories.includes(c)
        ? form.categories.filter((x) => x !== c)
        : [...form.categories, c]
    );

  return (
    <div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button
          type="button"
          className="primary-button"
          onClick={() => {
            setForm(EMPTY);
            setError("");
            setMode("create");
          }}
        >
          + Nuevo perfil
        </button>
        <button type="button" className="secondary-button" onClick={openEdit} disabled={!selected}>
          ✎ Editar
        </button>
        <button
          type="button"
          className="secondary-button"
          style={{ color: "#dc2626", borderColor: "rgba(220,38,38,0.3)" }}
          onClick={remove}
          disabled={!selected || users.length <= 1}
        >
          ✕ Eliminar
        </button>
      </div>

      {!mode && error && (
        <p role="alert" style={{ color: "#dc2626", marginTop: 8, fontSize: "0.88rem" }}>
          {error}
        </p>
      )}

      {mode && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "1rem",
          }}
        >
          <div className="panel" style={{ width: "100%", maxWidth: 480 }}>
            <div className="panel-header">
              <h3>{mode === "create" ? "Crear Nuevo Perfil" : `Editar Perfil (${selected})`}</h3>
            </div>

            <form onSubmit={save} style={{ display: "grid", gap: 12 }}>
              <label style={{ display: "grid", gap: 4, fontSize: "0.88rem", fontWeight: 500 }}>
                Nombre completo *
                <input
                  required
                  maxLength={100}
                  value={form.name}
                  placeholder="Ej. Carlos Mendoza"
                  onChange={(e) => set("name", e.target.value)}
                  style={{ padding: "0.55rem 0.75rem", borderRadius: 8, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 4, fontSize: "0.88rem", fontWeight: 500 }}>
                Rol organizacional *
                <input
                  required
                  maxLength={100}
                  value={form.role}
                  placeholder="Ej. Risk Analyst"
                  onChange={(e) => set("role", e.target.value)}
                  style={{ padding: "0.55rem 0.75rem", borderRadius: 8, border: "1px solid #cbd5e1" }}
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label style={{ display: "grid", gap: 4, fontSize: "0.88rem", fontWeight: 500 }}>
                  Área (código)
                  <input
                    placeholder="AREA-IND"
                    value={form.area}
                    onChange={(e) => set("area", e.target.value)}
                    style={{ padding: "0.55rem 0.75rem", borderRadius: 8, border: "1px solid #cbd5e1" }}
                  />
                </label>

                <label style={{ display: "grid", gap: 4, fontSize: "0.88rem", fontWeight: 500 }}>
                  Proceso (código)
                  <input
                    placeholder="PROC-MAINT"
                    value={form.process}
                    onChange={(e) => set("process", e.target.value)}
                    style={{ padding: "0.55rem 0.75rem", borderRadius: 8, border: "1px solid #cbd5e1" }}
                  />
                </label>
              </div>

              <div>
                <span style={{ display: "block", fontSize: "0.88rem", fontWeight: 500, marginBottom: 6 }}>
                  Categorías de interés
                </span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {CATEGORIES.map((c) => {
                    const active = form.categories.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggle(c)}
                        style={{
                          padding: "0.4rem 0.85rem",
                          borderRadius: 999,
                          fontSize: "0.84rem",
                          fontWeight: 500,
                          cursor: "pointer",
                          border: active ? "1px solid #2563eb" : "1px solid #cbd5e1",
                          background: active ? "#eff6ff" : "#f8fafc",
                          color: active ? "#1d4ed8" : "#475569",
                        }}
                      >
                        {active ? "✓ " : "+ "}
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <p role="alert" style={{ color: "#dc2626", fontSize: "0.85rem", margin: 0 }}>
                  {error}
                </p>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                <button type="button" className="secondary-button" onClick={close}>
                  Cancelar
                </button>
                <button type="submit" className="primary-button" disabled={busy}>
                  {busy ? "Guardando..." : "Guardar perfil"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
