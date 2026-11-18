import requests

BASE_URL = "http://localhost:8000"

print("=== PRUEBAS DE INTEGRACIÓN Y EVALUACIÓN MULTI-PERFIL (SESIÓN 15) ===\n")

users = requests.get(f"{BASE_URL}/api/users").json()
for u in users:
    print(f"Probando Perfil: {u['name']} ({u['role']}) | Interés RDF: {u['interest']}")
    rec = requests.get(f"{BASE_URL}/api/agents/recommend/{u['id']}").json()
    print(f" -> Tripletas evaluadas: {rec['total_triples_queried']}")
    for item in rec["recommendations"]:
        print(f"    * Riesgo: {item['risk_title']} -> Control Recomendado: {item['recommended_control']} (Score: {item['score']})")
    print("-" * 60)

print("\n[TEST] Actualizando preferencia de U-01 a categoría Químico mediante Agente de Perfil...")
resp = requests.post(f"{BASE_URL}/api/agents/profile/update", json={
    "user_id": "U-01",
    "category_interest": "Químico",
    "rating": 5
}).json()
print("Respuesta Agente Perfil:", resp)

rec_updated = requests.get(f"{BASE_URL}/api/agents/recommend/U-01").json()
print(f"Nuevas recomendaciones personalizadas para {rec_updated['user']} (Interés: {rec_updated['active_interest']}):")
for item in rec_updated["recommendations"]:
    print(f"    * {item['risk_title']} -> {item['recommended_control']}")
