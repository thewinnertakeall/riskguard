"""Almacén RDF de calificaciones (feedback) y preferencias aprendidas."""
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
from rdflib import Graph, Literal, Namespace, RDF, XSD
from semantic.graph_loader import FEEDBACK_FILE

RGF = Namespace("http://riskguard.local/feedback#")


class FeedbackStore:
    def __init__(self, path=FEEDBACK_FILE):
        self.path = Path(path)
        self.graph = Graph()
        self.graph.bind("rgf", RGF)
        if self.path.exists():
            self.graph.parse(str(self.path), format="turtle")

    def save(self):
        self.graph.serialize(destination=str(self.path), format="turtle")

    def add(self, user, risk, rating):
        if rating not in (1, -1):
            raise ValueError("rating debe ser 1 (like) o -1 (dislike)")
        n = RGF[f"fb-{uuid4().hex[:12]}"]
        g = self.graph
        g.add((n, RDF.type, RGF.Feedback))
        g.add((n, RGF.user, Literal(user)))
        g.add((n, RGF.risk, Literal(risk)))
        g.add((n, RGF.rating, Literal(rating, datatype=XSD.integer)))
        g.add((n, RGF.timestamp, Literal(datetime.now(timezone.utc).isoformat(), datatype=XSD.dateTime)))
        self.save()
        return n

    def ratings(self, user):
        """Última calificación por riesgo: {risk_code: 1 | -1}."""
        latest = {}
        for n in self.graph.subjects(RDF.type, RGF.Feedback):
            if str(self.graph.value(n, RGF.user)) != user:
                continue
            ts = str(self.graph.value(n, RGF.timestamp))
            risk = str(self.graph.value(n, RGF.risk))
            val = int(self.graph.value(n, RGF.rating))
            if risk not in latest or ts >= latest[risk][0]:
                latest[risk] = (ts, val)
        return {r: v for r, (_, v) in latest.items()}

    def set_preferences(self, user, weights):
        for s in list(self.graph.subjects(RDF.type, RGF.LearnedPreference)):
            if str(self.graph.value(s, RGF.user)) == user:
                self.graph.remove((s, None, None))
        for cat, w in weights.items():
            if w == 0:
                continue
            n = RGF[f"pref-{user}-{cat}".replace(" ", "_")]
            self.graph.add((n, RDF.type, RGF.LearnedPreference))
            self.graph.add((n, RGF.user, Literal(user)))
            self.graph.add((n, RGF.category, Literal(cat)))
            self.graph.add((n, RGF.weight, Literal(float(w), datatype=XSD.decimal)))
        self.save()

    def preferences(self, user):
        out = {}
        for s in self.graph.subjects(RDF.type, RGF.LearnedPreference):
            if str(self.graph.value(s, RGF.user)) == user:
                out[str(self.graph.value(s, RGF.category))] = float(str(self.graph.value(s, RGF.weight)))
        return out

