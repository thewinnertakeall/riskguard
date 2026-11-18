"""Recomendación sobre RDF: perfiles de usuario + contenido de RiskGuard."""
import re
from pathlib import Path

from rdflib import Graph

from semantic.storage import RDFStorage
from semantic.storage.rdf_storage import SPARQL_LOCK

ROOT = Path(__file__).resolve().parents[1]
QUERIES_DIR = Path(__file__).resolve().parent / "queries"
USERS_FILE = ROOT / "data" / "riskguard_users.ttl"
_USER_CODE = re.compile(r"^[A-Za-z0-9_-]{1,50}$")


class RecommendationService:
    def __init__(self, content_storage=None, users_storage=None):
        self.content_storage = content_storage or RDFStorage()
        self.users_storage = users_storage or RDFStorage(USERS_FILE)

    def _graph(self):
        graph = Graph()
        graph += self.content_storage.load()
        graph += self.users_storage.load()
        return graph

    def _run(self, query_file, user_code=None):
        text = (QUERIES_DIR / query_file).read_text(encoding="utf-8")
        if user_code is not None:
            if not _USER_CODE.match(user_code):
                raise ValueError("Invalid user code")
            text = text.replace("__USER_CODE__", user_code)
        graph = self._graph()
        with SPARQL_LOCK:
            rows = list(graph.query(text))
        return [
            {str(k): (v.toPython() if v is not None else None)
             for k, v in row.asdict().items()}
            for row in rows
        ]

    def list_users(self):
        return self._run("00_users.rq")

    def get_profile(self, user_code):
        rows = self._run("01_user_profile.rq", user_code)
        return rows[0] if rows else None

    def catalog(self):
        return self._run("02_content_catalog.rq")

    def recommend(self, user_code, limit=10):
        rows = self._run("03_recommend_content.rq", user_code)
        return rows[:max(1, min(limit, 50))]
