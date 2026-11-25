"""Alta, edición y baja de perfiles de usuario en RDF (con auditoría)."""
import re
from pydantic import BaseModel, Field
from rdflib import Literal, Namespace, URIRef
from rdflib.namespace import RDF

RG = Namespace("http://riskguard.org/ontology#")
CODE_RE = re.compile(r"^USR-\d{3,}$")
REF_RE = re.compile(r"^[A-Za-z0-9_-]{1,40}$")
CATEGORIES = ("Technological", "Social", "Natural")


class UserExists(Exception):
    pass


class UserNotFound(Exception):
    pass


class LastUser(Exception):
    pass


class UserIn(BaseModel):
    code: str | None = None
    name: str = Field(min_length=1, max_length=100)
    role: str = Field(min_length=1, max_length=100)
    area: str | None = None
    process: str | None = None
    categories: list[str] = []


def _uri(code):
    return URIRef(f"{RG}user/{code}")


def _codes(g):
    return sorted(str(c) for u in g.subjects(RDF.type, RG.User)
                  for c in g.objects(u, RG.code))


def _clean(data):
    cats = list(dict.fromkeys(data.categories))
    bad = [c for c in cats if c not in CATEGORIES]
    if bad:
        raise ValueError(f"Categorías no válidas: {bad}")
    for v in (data.area, data.process):
        if v and not REF_RE.match(v):
            raise ValueError("Código de área o proceso no válido")
    return cats


def _fill(g, u, data, cats):
    g.add((u, RDF.type, RG.User))
    g.add((u, RG.name, Literal(data.name.strip())))
    g.add((u, RG.role, Literal(data.role.strip())))
    for c in cats:
        g.add((u, RG.interestedInCategory, Literal(c)))
    if data.area:
        g.add((u, RG.worksInArea, URIRef(f"{RG}area/{data.area}")))
    if data.process:
        g.add((u, RG.responsibleFor, URIRef(f"{RG}process/{data.process}")))


def create_user(storage, data):
    g = storage.load()
    cats = _clean(data)
    codes = _codes(g)
    nums = [int(c[4:]) for c in codes if c[4:].isdigit()]
    code = data.code or "USR-%03d" % (max(nums or [0]) + 1)
    if not CODE_RE.match(code):
        raise ValueError("El código debe tener el formato USR-001")
    if code in codes:
        raise UserExists(code)
    u = _uri(code)
    g.add((u, RG.code, Literal(code)))
    _fill(g, u, data, cats)
    storage.save(g, source="user_create")
    return code


def update_user(storage, code, data):
    g = storage.load()
    cats = _clean(data)
    if code not in _codes(g):
        raise UserNotFound(code)
    u = _uri(code)
    for p in (RG.name, RG.role, RG.interestedInCategory,
              RG.worksInArea, RG.responsibleFor):
        g.remove((u, p, None))
    _fill(g, u, data, cats)
    storage.save(g, source="user_update")


def delete_user(storage, code):
    g = storage.load()
    codes = _codes(g)
    if code not in codes:
        raise UserNotFound(code)
    if len(codes) <= 1:
        raise LastUser(code)
    u = _uri(code)
    g.remove((u, None, None))
    g.remove((None, None, u))
    storage.save(g, source="user_delete")

