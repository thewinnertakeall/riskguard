"""UserProfileAgent: construye el perfil desde RDF y aprende de las interacciones."""
import re
from rdflib import Literal, RDF
from semantic.graph_loader import load_graph, rg_ns, local, display, risk_code
from semantic.feedback_store import FeedbackStore

USER_TYPES = {"user", "usuario", "userprofile", "profile", "person"}
CODE_RE = re.compile(r"USR-[A-Za-z0-9]+")
MAX_WEIGHT = 3


def user_code_of(g, node):
    m = CODE_RE.search(str(node))
    if m:
        return m.group(0)
    for o in g.objects(node, None):
        if isinstance(o, Literal) and CODE_RE.fullmatch(str(o)):
            return str(o)
    return None


def user_nodes(g):
    found = {}
    for s, o in g.subject_objects(RDF.type):
        if local(o).lower() in USER_TYPES:
            code = user_code_of(g, s)
            if code:
                found[code] = s
    return found


def risk_categories(g, rg):
    return {risk_code(g, rg, s): str(o) for s, o in g.subject_objects(rg.category)}


def _values(g, node, keys, split=False):
    out = []
    for p, o in g.predicate_objects(node):
        if any(k in local(p).lower() for k in keys):
            v = display(g, o)
            out.extend(x.strip() for x in v.split(",")) if split else out.append(v)
    return [x for x in out if x]


class UserProfileAgent:
    name = "UserProfileAgent"

    def __init__(self, store=None):
        self.store = store or FeedbackStore()

    def analyze(self, context):
        code = context["user_code"]
        g = load_graph()
        rg = rg_ns(g)
        node = user_nodes(g).get(code)
        ratings = self.store.ratings(code)
        cats = risk_categories(g, rg)
        weights = {}
        for risk, val in ratings.items():
            cat = cats.get(risk)
            if cat:
                weights[cat] = max(-MAX_WEIGHT, min(MAX_WEIGHT, weights.get(cat, 0) + val))
        return {
            "agent": self.name,
            "user_code": code,
            "known_user": node is not None,
            "interests": _values(g, node, ("interest", "interes"), split=True) if node else [],
            "area": _values(g, node, ("area",)) if node else [],
            "process": _values(g, node, ("process", "proceso", "responsible")) if node else [],
            "ratings": ratings,
            "likes": sum(1 for v in ratings.values() if v > 0),
            "dislikes": sum(1 for v in ratings.values() if v < 0),
            "learned_weights": weights,
        }

    def record_interaction(self, user_code, risk_code_, rating):
        g = load_graph()
        if risk_code_ not in risk_categories(g, rg_ns(g)):
            raise ValueError(f"Riesgo desconocido: {risk_code_}")
        self.store.add(user_code, risk_code_, rating)
        profile = self.analyze({"user_code": user_code})
        self.store.set_preferences(user_code, profile["learned_weights"])
        return profile
