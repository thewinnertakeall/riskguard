from concurrent.futures import ThreadPoolExecutor

from rdflib import Graph, Literal, URIRef

import semantic  # noqa: F401  (instala el candado SPARQL)


def test_graph_query_is_safe_under_concurrency():
    g = Graph()
    g.add((URIRef("http://x/s"), URIRef("http://x/p"), Literal("v")))

    def run(_):
        return len(list(g.query("SELECT ?s WHERE { ?s ?p ?o }")))

    with ThreadPoolExecutor(8) as pool:
        assert set(pool.map(run, range(100))) == {1}
