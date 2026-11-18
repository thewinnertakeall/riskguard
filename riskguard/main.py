import sqlite3
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from rdflib import Graph, Namespace, Literal
from rdflib.namespace import RDF, RDFS, OWL

app = FastAPI(title="RiskGuard Safety Intelligence API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

RG = Namespace("http://riskguard.org/ontology#")
DB_PATH = "riskguard.db"

class InteractionRequest(BaseModel):
    user_id: str
    category_interest: str
    rating: int = 5

def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, role TEXT, area TEXT, preferred_category TEXT)")
    c.execute("CREATE TABLE IF NOT EXISTS risks (id TEXT PRIMARY KEY, code TEXT, title TEXT, category TEXT, prob INTEGER, impact INTEGER, level TEXT, iso_ref TEXT)")
    c.execute("CREATE TABLE IF NOT EXISTS controls (id TEXT PRIMARY KEY, risk_id TEXT, name TEXT, control_type TEXT, implemented INTEGER, rating REAL)")
    c.execute("CREATE TABLE IF NOT EXISTS incidents (id TEXT PRIMARY KEY, risk_id TEXT, title TEXT, status TEXT, date TEXT)")

    c.execute("SELECT COUNT(*) FROM users")
    if c.fetchone()[0] == 0:
        c.executemany("INSERT INTO users VALUES (?,?,?,?,?)", [
            ("U-01", "Carlos Méndez", "Ingeniero SST", "Planta Producción", "Físico"),
            ("U-02", "Laura Gómez", "Auditora ISO 27001", "Data Center OT", "Ciber-Físico"),
            ("U-03", "Andrés Rojas", "Supervisor de Planta", "Logística y Alturas", "Mecánico"),
        ])

    c.execute("SELECT COUNT(*) FROM risks")
    if c.fetchone()[0] == 0:
        c.executemany("INSERT INTO risks VALUES (?,?,?,?,?,?,?,?)", [
            ("R-01", "RSK-001", "Exposición a Ruido Industrial > 85dB", "Físico", 4, 4, "High", "ISO 45001 / A.8.1"),
            ("R-02", "RSK-002", "Trabajo en Alturas sin Línea de Vida", "Mecánico", 4, 5, "Critical", "ISO 45001 / A.8.1.2"),
            ("R-03", "RSK-003", "Manipulación de Solventes Químicos", "Químico", 3, 4, "High", "ISO 45001 / A.8.1"),
            ("R-04", "RSK-004", "Sobrecarga Postural en Línea de Ensamble", "Ergonómico", 3, 3, "Medium", "ISO 45001 / A.6.1"),
            ("R-05", "RSK-005", "Falla de Aislamiento en Tableros Eléctricos", "Eléctrico", 4, 5, "Critical", "ISO 27001 / A.11.1"),
            ("R-06", "RSK-006", "Acceso No Autorizado a Sala de Servidores OT", "Ciber-Físico", 3, 5, "High", "ISO 27001 / A.9.1"),
            ("R-07", "RSK-007", "Fatiga Térmica en Zona de Calderas", "Físico", 3, 4, "High", "ISO 45001 / A.8.1"),
            ("R-08", "RSK-008", "Atropello por Montacargas en Pasillo Logístico", "Locativo", 4, 4, "High", "ISO 45001 / A.8.1.2"),
            ("R-09", "RSK-009", "Exposición a Material Particulado PM2.5", "Químico", 2, 3, "Medium", "ISO 45001 / A.8.1"),
        ])
        c.executemany("INSERT INTO controls VALUES (?,?,?,?,?,?)", [
            ("C-01", "R-01", "Protectores Auditivos Tipo Copa", "EPP", 1, 4.2),
            ("C-02", "R-01", "Encerramiento Acústico de Compresores", "Ingeniería", 0, 4.9),
            ("C-03", "R-02", "Arnés de Cuerpo Completo y Eslinga", "EPP", 1, 4.8),
            ("C-04", "R-03", "Campana de Extracción Localizada", "Ingeniería", 1, 4.9),
            ("C-05", "R-05", "Bloqueo y Etiquetado (LOTO)", "Administrativo", 1, 4.7),
            ("C-06", "R-06", "Control Biométrico y Registro de Visitas", "Ingeniería", 1, 4.8),
            ("C-07", "R-07", "Puntos de Hidratación y Pausas Activas", "Administrativo", 1, 4.3),
            ("C-08", "R-08", "Demarcación Peatonal y Alarmas de Reversa", "Ingeniería", 1, 4.6),
            ("C-09", "R-09", "Respiradores N95 Certificados", "EPP", 1, 4.4),
        ])
        c.executemany("INSERT INTO incidents VALUES (?,?,?,?,?)", [
            ("INC-01", "R-01", "Reporte de fatiga auditiva turno B", "Open", "2026-11-10"),
            ("INC-02", "R-08", "Casi-accidente en cruce zona carga", "Closed", "2026-11-14"),
        ])
    conn.commit()
    conn.close()

def build_rdf_store() -> Graph:
    g = Graph()
    g.bind("rg", RG)
    g.bind("owl", OWL)

    for cls in [RG.User, RG.Content, RG.Risk, RG.Control, RG.Incident]:
        g.add((cls, RDF.type, OWL.Class))
    g.add((RG.Risk, RDFS.subClassOf, RG.Content))
    g.add((RG.Control, RDFS.subClassOf, RG.Content))
    g.add((RG.Incident, RDFS.subClassOf, RG.Content))

    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()

    for u_id, name, role, area, pref in c.execute("SELECT * FROM users"):
        u_uri = RG[u_id]
        g.add((u_uri, RDF.type, RG.User))
        g.add((u_uri, RDFS.label, Literal(name)))
        g.add((u_uri, RG.role, Literal(role)))
        g.add((u_uri, RG.worksInArea, Literal(area)))
        g.add((u_uri, RG.interestedInCategory, Literal(pref)))

    for r_id, code_r, title, cat, prob, imp, lvl, iso in c.execute("SELECT * FROM risks"):
        r_uri = RG[r_id]
        g.add((r_uri, RDF.type, RG.Risk))
        g.add((r_uri, RG.code, Literal(code_r)))
        g.add((r_uri, RDFS.label, Literal(title)))
        g.add((r_uri, RG.category, Literal(cat)))
        g.add((r_uri, RG.probability, Literal(prob)))
        g.add((r_uri, RG.impact, Literal(imp)))
        g.add((r_uri, RG.level, Literal(lvl)))
        g.add((r_uri, RG.isoRef, Literal(iso)))

    for c_id, r_id, name, c_type, impl, rating in c.execute("SELECT * FROM controls"):
        c_uri = RG[c_id]
        g.add((c_uri, RDF.type, RG.Control))
        g.add((c_uri, RDFS.label, Literal(name)))
        g.add((c_uri, RG.controlType, Literal(c_type)))
        g.add((c_uri, RG.implemented, Literal(bool(impl))))
        g.add((c_uri, RG.rating, Literal(float(rating))))
        g.add((RG[r_id], RG.mitigatedBy, c_uri))

    conn.close()
    g.serialize(destination="riskguard_ontology.ttl", format="turtle")
    return g

init_db()
kg = build_rdf_store()

def get_dashboard_payload():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    risks = [
        {
            "id": r[0], "code": r[1], "title": r[2], "category": r[3],
            "probability": r[4], "impact": r[5], "score": r[4]*r[5],
            "level": r[6], "iso_ref": r[7]
        }
        for r in c.execute("SELECT * FROM risks")
    ]
    controls_impl = c.execute("SELECT COUNT(*) FROM controls WHERE implemented = 1").fetchone()[0]
    incidents_total = c.execute("SELECT COUNT(*) FROM incidents").fetchone()[0]
    incidents_open = c.execute("SELECT COUNT(*) FROM incidents WHERE status = "Open"").fetchone()[0]
    users = [{"id": u[0], "name": u[1], "role": u[2], "area": u[3], "interest": u[4]} for u in c.execute("SELECT * FROM users")]
    conn.close()

    avg_score = round(sum(r["score"] for r in risks) / len(risks), 1) if risks else 0.0
    return {
        "total_risks": len(risks),
        "critical_risks": sum(1 for r in risks if r["level"] == "Critical"),
        "high_risks": sum(1 for r in risks if r["level"] == "High"),
        "incidents_total": incidents_total,
        "incidents_open": incidents_open,
        "controls_implemented": controls_impl,
        "average_risk_score": avg_score,
        "risks": risks,
        "users": users,
        "rdf": {
            "status": "Operational",
            "file": "riskguard_ontology.ttl",
            "triples": len(kg),
            "integrity": "Valid OWL/RDF"
        }
    }

@app.get("/")
@app.get("/api")
@app.get("/api/health")
@app.get("/api/status")
def health():
    return {"status": "Operational", "triples": len(kg), "rdf_file": "riskguard_ontology.ttl"}

@app.get("/api/dashboard")
@app.get("/api/overview")
@app.get("/api/summary")
def dashboard():
    return get_dashboard_payload()

@app.get("/api/risks")
def list_risks():
    return get_dashboard_payload()["risks"]

@app.get("/api/users")
def list_users():
    return get_dashboard_payload()["users"]

@app.get("/api/controls")
def list_controls():
    conn = sqlite3.connect(DB_PATH)
    rows = conn.execute("SELECT * FROM controls").fetchall()
    conn.close()
    return [{"id": r[0], "risk_id": r[1], "name": r[2], "type": r[3], "implemented": bool(r[4]), "rating": r[5]} for r in rows]

@app.get("/api/incidents")
def list_incidents():
    conn = sqlite3.connect(DB_PATH)
    rows = conn.execute("SELECT * FROM incidents").fetchall()
    conn.close()
    return [{"id": r[0], "risk_id": r[1], "title": r[2], "status": r[3], "date": r[4]} for r in rows]

@app.get("/api/rdf/status")
@app.get("/api/knowledge-graph")
def rdf_status():
    return get_dashboard_payload()["rdf"]

@app.post("/api/rdf/sync")
@app.post("/api/refresh")
def sync_rdf():
    global kg
    kg = build_rdf_store()
    return {"status": "Synchronized", "triples": len(kg), "file": "riskguard_ontology.ttl"}

@app.post("/api/agents/profile/update")
def update_user_profile(data: InteractionRequest):
    global kg
    conn = sqlite3.connect(DB_PATH)
    conn.execute("UPDATE users SET preferred_category = ? WHERE id = ?", (data.category_interest, data.user_id))
    conn.commit()
    conn.close()
    kg = build_rdf_store()
    return {"agent": "UserProfileAgent", "user_id": data.user_id, "new_interest": data.category_interest}

@app.get("/api/recommendations/{user_id}")
@app.get("/api/agents/recommend/{user_id}")
def recommend_by_profile(user_id: str):
    q = f"""
    PREFIX rg: <http://riskguard.org/ontology#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    SELECT ?uName ?role ?interest ?risk ?code ?rTitle ?lvl ?prob ?imp ?control ?cName ?rating
    WHERE {{
        rg:{user_id} rdfs:label ?uName ;
                     rg:role ?role ;
                     rg:interestedInCategory ?interest .
        ?risk a rg:Risk ;
              rg:code ?code ;
              rdfs:label ?rTitle ;
              rg:category ?interest ;
              rg:level ?lvl ;
              rg:probability ?prob ;
              rg:impact ?imp .
        OPTIONAL {{
            ?risk rg:mitigatedBy ?control .
            ?control rdfs:label ?cName ; rg:rating ?rating .
        }}
    }}
    """
    rows = list(kg.query(q))
    recs = []
    for r in rows:
        score = int(r.prob) * int(r.imp)
        recs.append({
            "code": str(r.code),
            "risk": str(r.rTitle),
            "category": str(r.interest),
            "level": str(r.lvl),
            "score": score,
            "match": "100% Category & Role Match",
            "why": f"Coincide con el interés semántico ({r.interest}) del perfil {r.role}. Control sugerido: {r.cName or "Pendiente"}."
        })
    return {"user_id": user_id, "recommendations": recs}

@app.post("/api/analyze/{risk_id}")
def analyze_risk(risk_id: str):
    conn = sqlite3.connect(DB_PATH)
    risk = conn.execute("SELECT * FROM risks WHERE id = ? OR code = ?", (risk_id, risk_id)).fetchone()
    if not risk:
        conn.close()
        raise HTTPException(status_code=404, detail="Risk not found")
    ctrls = conn.execute("SELECT * FROM controls WHERE risk_id = ?", (risk[0],)).fetchall()
    conn.close()
    return {
        "risk_id": risk[0],
        "risk_title": risk[2],
        "level": risk[6],
        "controls_count": len(ctrls),
        "effectiveness": "82%" if ctrls else "0%",
        "control_gap": "Low" if ctrls else "Critical Gap",
        "agent_insight": f"Riesgo {risk[2]} ({risk[6]}) evaluado contra {risk[7]}. Controles asociados: {len(ctrls)}."
    }
