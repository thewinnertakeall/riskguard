# Almacenamiento de datos RDF — RiskGuard

## Objetivo
Persistir el grafo de conocimiento (riesgos, causas, controles, incidentes,
procesos, áreas y ubicaciones) en un archivo RDF/Turtle, de forma segura y con
evidencia verificable de cada escritura.

## Componentes
| Pieza | Ubicación |
|---|---|
| Clase `RDFStorage` (única) | `semantic/storage/rdf_storage.py` |
| ETL SQL → RDF | `semantic/sql_to_rdf.py` |
| Archivo RDF | `data/riskguard.ttl` |
| Bitácora de auditoría | `data/riskguard.audit.jsonl` |
| Backups rotativos | `data/backups/riskguard_<fecha>.ttl` |
| Repositorio SPARQL | `infrastructure/semantic/rdf_semantic_repository.py` |

`infrastructure/semantic/rdf_storage.py` solo reexporta la clase única por
compatibilidad.

## Flujo de escritura (`save`)
1. Serializar el grafo a un archivo temporal en la misma carpeta.
2. Volver a leer el temporal y comparar el número de triples (validación).
3. Si el contenido cambió, copiar el archivo anterior a `data/backups/`
   (se conservan los 5 más recientes).
4. Reemplazar el archivo con `os.replace` (operación atómica).
5. Calcular el SHA-256 del archivo y registrar la operación en la bitácora.

Si cualquier paso falla antes del reemplazo, el RDF anterior queda intacto.

## Bitácora (constancia)
Un registro JSON por línea. Campos: `seq`, `timestamp` (UTC), `event`,
`source` (p. ej. `etl_sql_to_rdf`), `triples`, `size_bytes`, `sha256`,
`unchanged`, `backup_file`, `prev_hash` y `entry_hash`.

Cada registro incluye el hash del anterior (`prev_hash`) y su propio hash
(`entry_hash`), de modo que modificar, borrar o reordenar una línea rompe la
cadena.

## Verificación de integridad
`verify_integrity()` devuelve uno de:

| Estado | Significado |
|---|---|
| `ok` | El archivo coincide con el último guardado registrado |
| `no_audit` | Aún no hay registros en la bitácora |
| `missing` | El archivo RDF no existe |
| `modified_outside_storage` | El `.ttl` cambió fuera de `RDFStorage` |
| `audit_chain_broken` | La bitácora fue alterada |

## API
- `GET /api/semantic/status` — estado, triples, SHA-256, último guardado e integridad.
- `GET /api/semantic/history?limit=20` — últimas entradas de la bitácora.
- `GET /api/semantic/integrity` — verificación completa.
- `POST /api/semantic/sync` — regenera el RDF desde SQLite.

El panel *System Status* del frontend muestra integridad, último guardado,
triples y huella del archivo.

## Verificación manual
```bash
python -c "from semantic.storage import RDFStorage; print(RDFStorage().verify_integrity()['status'])"
sha256sum data/riskguard.ttl
tail -1 data/riskguard.audit.jsonl
```
El `sha256` de la última línea debe coincidir con `sha256sum`.

## Pruebas
`tests/semantic/test_rdf_storage.py` (guardado, carga, errores) y
`tests/semantic/test_rdf_storage_audit.py` (bitácora, manipulación del archivo,
manipulación de la cadena, backups y restauración, guardado sin cambios).

## Línea base verificada (4 nov 2026)
152 triples, 18 sujetos (9 riesgos, 3 incidentes, 2 procesos, 1 área,
1 causa, 1 control, 1 ubicación).

## Usuarios, contenido y recomendación
- Dataset de usuarios: `data/riskguard_users.ttl` (separado del contenido para
  que el ETL no lo sobrescriba), poblado con
  `scripts/populate_user_profiles.py` y auditado con `RDFStorage`.
- Modelo: `rg:User` (`rg:code`, `rg:name`, `rg:role`, `rg:worksInArea`,
  `rg:responsibleFor`, `rg:interestedInCategory`, `rg:hasViewed`);
  `rg:Risk`, `rg:Control` y `rg:Incident` son subclases de `rg:Content`.
- Consultas SPARQL: `semantic/queries/` (usuarios, perfil, catálogo y
  recomendación por afinidad: área 2, proceso 2, categoría 1; excluye lo ya visto).
- Apache Jena: `scripts/jena_load.sh` carga ambos `.ttl` en TDB2
  (`data/tdb2`) y se consulta con `tdb2.tdbquery`. Repetir tras cada ETL.
- API: `GET /api/semantic/users`, `/api/semantic/users/{codigo}` y
  `/api/semantic/recommendations/{codigo}?limit=N`.
