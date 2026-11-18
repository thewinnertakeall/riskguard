import { useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
const ACTIONS = [
  ["like", "👍 Me gusta"],
  ["dislike", "👎 No me gusta"],
  ["save", "🔖 Guardar"],
  ["hide", "🚫 Ocultar"],
];

export default function UserProfilePanel() {
  const [userCode, setUserCode] = useState("");
  const [topic, setTopic] = useState("");
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");

  const call = async (path, options) => {
    setError("");
    try {
      const res = await fetch(`${API}/api/profile/${path}`, options);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.detail || `Error ${res.status}`);
        return;
      }
      setProfile(await res.json());
    } catch {
      setError("No se pudo conectar con el API");
    }
  };

  const send = (action) =>
    call(`${userCode}/interactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic, action }),
    });

  const list = (title, items) => (
    <div>
      <h4>{title}</h4>
      {items.length === 0 && <p>—</p>}
      <ul>
        {items.map((p) => (
          <li key={p.topic}>
            {p.topic} ({p.score.toFixed(1)} · {p.interactions} interacciones)
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <section>
      <h3>Perfil de usuario (agente de preferencias)</h3>
      <input placeholder="Código de usuario" value={userCode}
             onChange={(e) => setUserCode(e.target.value)} />
      <input placeholder="Tema (ej. Ciberseguridad)" value={topic}
             onChange={(e) => setTopic(e.target.value)} />
      <button onClick={() => call(userCode)} disabled={!userCode}>Ver perfil</button>
      <div>
        {ACTIONS.map(([action, label]) => (
          <button key={action} onClick={() => send(action)}
                  disabled={!userCode || !topic}>
            {label}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {profile && (
        <>
          {list("Gustos", profile.likes)}
          {list("Disgustos", profile.dislikes)}
          {list("Neutrales", profile.neutral)}
        </>
      )}
    </section>
  );
}
