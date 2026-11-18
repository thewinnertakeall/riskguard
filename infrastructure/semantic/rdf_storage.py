"""Compatibilidad: la clase única vive en semantic/storage/rdf_storage.py."""
from semantic.storage.rdf_storage import RDFStorage, RDFStorageError

__all__ = ["RDFStorage", "RDFStorageError"]
