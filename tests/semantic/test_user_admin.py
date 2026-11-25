import pytest
from rdflib import Graph, URIRef
from semantic.user_admin import (
    RG, UserIn, UserExists, UserNotFound, LastUser,
    create_user, update_user, delete_user, _uri, _codes,
)


class FakeStorage:
    def __init__(self):
        self.g = Graph()
        self.sources = []

    def load(self):
        return self.g

    def save(self, graph, source="manual", backup=True):
        self.g = graph
        self.sources.append(source)


def mk(name="Ana", **kw):
    return UserIn(name=name, role="Analyst", **kw)


def test_create_assigns_sequential_codes():
    s = FakeStorage()
    assert create_user(s, mk()) == "USR-001"
    assert create_user(s, mk("Luis")) == "USR-002"
    assert s.sources == ["user_create", "user_create"]


def test_duplicate_and_invalid_rejected():
    s = FakeStorage()
    create_user(s, mk(code="USR-010"))
    with pytest.raises(UserExists):
        create_user(s, mk(code="USR-010"))
    with pytest.raises(ValueError):
        create_user(s, mk(categories=["Fiscal"]))
    with pytest.raises(ValueError):
        create_user(s, mk(code="X1"))


def test_update_keeps_history():
    s = FakeStorage()
    code = create_user(s, mk(categories=["Social"]))
    seen = URIRef(f"{RG}risk/T-NAT-001")
    s.g.add((_uri(code), RG.hasViewed, seen))
    update_user(s, code, mk("Ana M.", categories=["Natural"], area="AREA-IND"))
    assert (_uri(code), RG.hasViewed, seen) in s.g
    cats = {str(o) for o in s.g.objects(_uri(code), RG.interestedInCategory)}
    assert cats == {"Natural"}
    with pytest.raises(UserNotFound):
        update_user(s, "USR-099", mk())


def test_delete_and_last_user_protected():
    s = FakeStorage()
    a = create_user(s, mk())
    b = create_user(s, mk("Luis"))
    delete_user(s, a)
    assert _codes(s.g) == [b]
    with pytest.raises(LastUser):
        delete_user(s, b)

