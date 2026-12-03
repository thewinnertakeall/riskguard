# Evidencia de Pruebas de Usabilidad y Calidad UI — RiskGuard

## 1. Hallazgos Corregidos (Evaluación Heurística)
- **Prevención de errores (Heurística #5):** Eliminación de registro inconsistente (`INC-003` con fecha 1997 y severidad contradictoria) en SQLite y grafo RDF (`riskguard.ttl`).
- **Diseño estético y minimalista (Heurística #8):** Corrección de desbordamiento horizontal en tablas (`Dashboard`, `ISO 27001`), ajuste de píldoras de estado (`Active`, `Partial`, `Implemented`, `Not Implemented`) y contraste WCAG AA en etiquetas y badges.
- **Consistencia y estándares (Heurística #4):** Normalización de márgenes entre botones de acción (`Edit`, `Delete`, `Analyze`) y control de `z-index` en selectores desplegables.

## 2. Ejecución Automatizada (Playwright @ 1366x768)
- Vistas auditadas: `Dashboard`, `Risk Register`, `Incidents`, `Controls`, `ISO 27001`.
- Validaciones aprobadas: `0` desbordamientos horizontales, `0` badges partidos en múltiples líneas, `0` errores en consola del navegador.
- Evidencias visuales generadas en `frontend/audit-*.png`.
