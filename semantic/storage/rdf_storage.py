"""
RDF persistent storage for RiskGuard (clase única).

- Carga, validación y guardado atómico en Turtle
- Backups rotativos antes de sobrescribir
- Bitácora de auditoría JSONL encadenada con SHA-256 (constancia)
- Verificación de integridad del archivo RDF
"""

import hashlib
import json
import os
import shutil
import tempfile
import threading
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

from rdflib import Graph
from rdflib.namespace import RDF


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_RDF_FILE = PROJECT_ROOT / "data" / "riskguard.ttl"
GENESIS_HASH = "0" * 64

# rdflib parsea SPARQL con pyparsing (no es thread-safe)
SPARQL_LOCK = threading.RLock()


class RDFStorageError(Exception):
    """Error de almacenamiento RDF."""


class RDFStorage:
    """Manage persistent RDF graph storage."""

    def __init__(self, rdf_file=None, backup_dir=None,
                 max_backups=5, audit_file=None):
        self.rdf_file = Path(rdf_file or DEFAULT_RDF_FILE)
        self.backup_dir = (
            Path(backup_dir) if backup_dir
            else self.rdf_file.parent / "backups"
        )
        self.audit_file = (
            Path(audit_file) if audit_file
            else self.rdf_file.with_name(self.rdf_file.stem + ".audit.jsonl")
        )
        self.max_backups = max_backups
        self._lock = threading.RLock()

    # ------------------------------------------------------------ carga
    def exists(self):
        return self.rdf_file.is_file() and self.rdf_file.stat().st_size > 0

    def load(self):
        """Load an existing Turtle graph."""
        if not self.rdf_file.exists():
            raise FileNotFoundError(f"RDF file not found: {self.rdf_file}")
        graph = Graph()
        graph.parse(str(self.rdf_file), format="turtle")
        return graph

    def _load_or_empty(self, bind_from=None):
        graph = Graph()
        if bind_from is not None:
            for prefix, ns in bind_from.namespaces():
                graph.bind(prefix, ns)
        if self.rdf_file.exists():
            graph.parse(str(self.rdf_file), format="turtle")
        return graph

    def count(self):
        return len(self.load())

    # ---------------------------------------------------------- guardado
    def save(self, graph, source="manual", backup=True):
        """
        Persist a graph atomically, back up the previous file and
        record the event in the audit log.
        """
        if not isinstance(graph, Graph):
            raise TypeError("Expected an rdflib.Graph instance")

        with self._lock:
            self.rdf_file.parent.mkdir(parents=True, exist_ok=True)
            temporary_path = None
            backup_file = None
            try:
                fd, tmp = tempfile.mkstemp(
                    dir=self.rdf_file.parent,
                    prefix=".riskguard_", suffix=".ttl",
                )
                os.close(fd)
                temporary_path = Path(tmp)

                graph.serialize(
                    destination=str(temporary_path),
                    format="turtle", encoding="utf-8",
                )

                check = Graph()
                check.parse(str(temporary_path), format="turtle")
                if len(check) != len(graph):
                    raise ValueError(
                        "RDF validation failed: triple count mismatch"
                    )

                unchanged = (
                    self.rdf_file.exists()
                    and self._file_sha256(self.rdf_file)
                    == self._file_sha256(temporary_path)
                )
                if backup and self.rdf_file.exists() and not unchanged:
                    backup_file = self._create_backup()

                os.replace(temporary_path, self.rdf_file)
                temporary_path = None
            finally:
                if temporary_path is not None:
                    temporary_path.unlink(missing_ok=True)

            result = {
                "success": True,
                "rdf_file": str(self.rdf_file),
                "triples": len(graph),
                "format": "turtle",
                "size_bytes": self.rdf_file.stat().st_size,
                "sha256": self._file_sha256(self.rdf_file),
                "unchanged": unchanged,
                "backup_file": str(backup_file) if backup_file else None,
            }
            try:
                entry = self._append_audit(
                    "save", source=source, triples=result["triples"],
                    size_bytes=result["size_bytes"], sha256=result["sha256"],
                    unchanged=unchanged, backup_file=result["backup_file"],
                )
                result["audit_seq"] = entry["seq"]
            except OSError as exc:
                result["audit_error"] = str(exc)
            return result

    # ----------------------------------------------------------- estado
    def status(self):
        """Return the current storage status."""
        if not self.rdf_file.exists():
            return {
                "success": False,
                "status": "missing",
                "rdf_file": str(self.rdf_file),
                "triples": 0,
            }
        graph = self.load()
        last = self._last_entry("save")
        return {
            "success": True,
            "status": "available",
            "rdf_file": str(self.rdf_file),
            "triples": len(graph),
            "format": "turtle",
            "size_bytes": self.rdf_file.stat().st_size,
            "sha256": self._file_sha256(self.rdf_file),
            "last_saved_at": last["timestamp"] if last else None,
            "integrity": self.verify_integrity()["status"],
        }

    def stats(self):
        graph = self.load()
        classes = Counter(
            str(o) for _, _, o in graph.triples((None, RDF.type, None))
        )
        return {
            "rdf_file": str(self.rdf_file),
            "triples": len(graph),
            "subjects": len(set(graph.subjects())),
            "entities_by_class": dict(classes),
        }

    # ---------------------------------------------- modificación incremental
    def merge(self, graph, source="merge"):
        with self._lock:
            current = self._load_or_empty(bind_from=graph)
            for triple in graph:
                current.add(triple)
            return self.save(current, source=source)

    def replace_entity(self, subject, new_triples, source="replace_entity"):
        with self._lock:
            current = self._load_or_empty()
            current.remove((subject, None, None))
            for triple in new_triples:
                current.add(triple)
            return self.save(current, source=source)

    def delete_entity(self, subject, cascade_references=True,
                      source="delete_entity"):
        with self._lock:
            current = self._load_or_empty()
            removed = len(list(current.triples((subject, None, None))))
            current.remove((subject, None, None))
            if cascade_references:
                removed += len(list(current.triples((None, None, subject))))
                current.remove((None, None, subject))
            result = self.save(current, source=source)
            result["removed_triples"] = removed
            return result

    def query(self, sparql, init_ns=None):
        graph = self.load()
        try:
            with SPARQL_LOCK:
                rows = list(graph.query(
                    sparql, initNs=init_ns or dict(graph.namespaces())
                ))
        except Exception as exc:
            raise RDFStorageError(f"Error SPARQL: {exc}") from exc
        return [
            {str(k): (str(v) if v is not None else None)
             for k, v in row.asdict().items()}
            for row in rows
        ]

    def export(self, destination, rdf_format="turtle"):
        destination = Path(destination)
        destination.parent.mkdir(parents=True, exist_ok=True)
        self.load().serialize(destination=str(destination),
                              format=rdf_format)
        return str(destination)

    # ------------------------------------------------------------ backups
    def _create_backup(self):
        self.backup_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
        target = self.backup_dir / f"{self.rdf_file.stem}_{stamp}.ttl"
        shutil.copy2(self.rdf_file, target)
        backups = self.list_backups()
        for old in backups[:max(0, len(backups) - self.max_backups)]:
            old.unlink(missing_ok=True)
        return target

    def list_backups(self):
        if not self.backup_dir.is_dir():
            return []
        return sorted(self.backup_dir.glob(f"{self.rdf_file.stem}_*.ttl"))

    def restore(self, backup_file=None):
        with self._lock:
            if backup_file is None:
                backups = self.list_backups()
                if not backups:
                    raise RDFStorageError("No hay backups disponibles")
                backup_file = backups[-1]
            graph = Graph()
            graph.parse(str(backup_file), format="turtle")
            return self.save(graph, source="restore")

    # ------------------------------------------- auditoría (constancia)
    @staticmethod
    def _digest(payload):
        raw = json.dumps(payload, sort_keys=True, ensure_ascii=False)
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    @staticmethod
    def _file_sha256(path):
        h = hashlib.sha256()
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(65536), b""):
                h.update(chunk)
        return h.hexdigest()

    def _entries(self):
        if not self.audit_file.exists():
            return
        with open(self.audit_file, encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    yield json.loads(line)

    def _last_entry(self, event=None):
        last = None
        for entry in self._entries():
            if event is None or entry.get("event") == event:
                last = entry
        return last

    def _append_audit(self, event, **data):
        last = self._last_entry()
        entry = {
            "seq": (last["seq"] + 1) if last else 1,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "event": event,
            **data,
            "prev_hash": last["entry_hash"] if last else GENESIS_HASH,
        }
        entry["entry_hash"] = self._digest(entry)
        self.audit_file.parent.mkdir(parents=True, exist_ok=True)
        with open(self.audit_file, "a", encoding="utf-8") as f:
            f.write(json.dumps(entry, ensure_ascii=False) + "\n")
            f.flush()
            os.fsync(f.fileno())
        return entry

    def history(self, limit=20):
        return list(self._entries())[-limit:]

    def _verify_chain(self):
        prev, count = GENESIS_HASH, 0
        for entry in self._entries():
            claimed = entry.pop("entry_hash", None)
            if entry.get("prev_hash") != prev or self._digest(entry) != claimed:
                return False, count, entry.get("seq")
            prev, count = claimed, count + 1
        return True, count, None

    def verify_integrity(self):
        """
        ok | no_audit | missing | modified_outside_storage
        | audit_chain_broken
        """
        chain_ok, entries, broken_seq = self._verify_chain()
        last_save = self._last_entry("save")
        if not chain_ok:
            status = "audit_chain_broken"
        elif last_save is None:
            status = "no_audit"
        elif not self.rdf_file.exists():
            status = "missing"
        elif self._file_sha256(self.rdf_file) != last_save["sha256"]:
            status = "modified_outside_storage"
        else:
            status = "ok"
        return {
            "status": status,
            "ok": status == "ok",
            "audit_entries": entries,
            "broken_at_seq": broken_seq,
            "last_save": last_save,
        }
