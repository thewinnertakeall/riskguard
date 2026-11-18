"""Serializa las consultas SPARQL de rdflib (su parser no es thread-safe)."""
import functools

from rdflib import Graph

from semantic.storage.rdf_storage import SPARQL_LOCK


def install():
    """Envuelve Graph.query con un candado. Es idempotente."""
    if getattr(Graph.query, "_riskguard_locked", False):
        return
    original = Graph.query

    @functools.wraps(original)
    def locked_query(self, *args, **kwargs):
        with SPARQL_LOCK:
            result = original(self, *args, **kwargs)
            if getattr(result, "type", None) == "SELECT":
                result.bindings  # SELECT es perezoso: se materializa aquí
            return result

    locked_query._riskguard_locked = True
    Graph.query = locked_query
