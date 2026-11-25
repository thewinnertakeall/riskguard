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
  const close = () => { setMode(null); setError(""); };

  async function openEdit() {
    setError("");
    try {
      const d = await getUserForm(selected);
      setForm({ name: d.name, role: d.role, area: d.area, process: d.process, categories: d.categories });
      setMode("edit");
    } catch (e) { setError(errorText(e)); }
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true); setError("");
    const body = { name: form.name, role: form.role, categories: form.categories,
                   area: form.area.trim() || null, process: form.process.trim() || null };
    try {
      if (mode === "create") onChanged((await createUser(body)).code);
      else { await updateUser(selected, body); onChanged(selected); }
      close();
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!window.confirm(`¿Eliminar el perfil ${selected}? Esta acción no se puede deshacer.`)) return;
    setError("");
    try { await deleteUser(selected); onChanged(null); }
    catch (e) { setError(errorText(e)); }
  }

  const toggle = (c) => set("categories",
    form.categories.includes(c) ? form.categories.filter((x) => x !== c) : [...form.categories, c]);

  return (
    <div style={{ margin: "12px 0" }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button onClick={() => { setForm(EMPTY); setError(""); setMode("create"); }}>Nuevo perfil</button>
        <button onClick={openEdit} disabled={!selected}>Editar</button>
        <button onClick={remove} disabled={!selected || users.length <= 1}>Eliminar</button>
      </div>
      {!mode && error && <p role="alert">{error}</p>}
      {mode && (
        <div onSubmit={save} style={{ marginTop: 12 }}>
          <form onSubmit={save} style={{ display: "grid", gap: 10, maxWidth: 520 }}>
            <strong>{mode === "create" ? "Nuevo perfil" : `Editar ${selected}`}</strong>
            <label>Nombre <input required maxLength={100} value={form.name} onChange={(e) => set("name", e.target.value)} /></label>
            <label>Rol <input required maxLength={100} value={form.role} onChange={(e) => set("role", e.target.value)} /></label>
            <label>Área (código) <input placeholder="AREA-IND" value={form.area} onChange={(e) => set("area", e.target.value)} /></label>
            <label>Proceso (código) <input placeholder="PROC-MAINT" value={form.process} onChange={(e) => set("process", e.target.value)} /></label>
            <div>Intereses:{" "}
              {CATEGORIES.map((c) => (
                <label key={c} style={{ marginRight: 12 }}>
                  <input type="checkbox" checked={form.categories.includes(c)} onChange={() => toggle(c)} /> {c}
                </label>
              ))}
            </div>
            {error && <p role="alert">{error}</p>}
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" disabled={busy}>{busy ? "Guardando..." : "Guardar"}</button>
              <button type="button" onClick={close}>Cancelar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
