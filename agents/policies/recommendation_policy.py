class RecommendationPolicy:
    """Builds a tailored multi-agent recommendation from Risk, Control, and Incident analyses."""

    RISK_ACTIONS = {
        "RISK-001": [
            "Implementar segmentación de red, MFA y monitoreo SIEM/SOC continuo (ISO 27001 A.8.5 / A.8.16).",
            "Ejecutar gestión acelerada de parches críticos, pentesting y respaldos inmutables aislados.",
        ],
        "T-TEC-002": [
            "Configurar alta disponibilidad (clústeres redundantes, balanceo y failover automático, ISO 27001 A.8.14).",
            "Implementar monitoreo proactivo de servidores y validar tiempos de recuperación (RTO/RPO).",
        ],
        "T-TEC-003": [
            "Aplicar estrategia de respaldos 3-2-1 automatizada con pruebas de restauración (ISO 27001 A.8.13).",
            "Restringir privilegios de escritura/borrado con control de acceso por roles (RBAC) y auditoría.",
        ],
        "T-SOC-001": [
            "Activar protocolos de diálogo temprano, mediación laboral y gestión preventiva de clima operativo.",
            "Reforzar planes de continuidad operativa y seguridad física ante interrupciones de turno.",
        ],
        "T-SOC-002": [
            "Reestructurar turnos para controlar fatiga y asegurar pausas activas en maniobras críticas.",
            "Ejecutar reentrenamiento práctico, listas de verificación pre-operacionales y supervisión en puesto.",
        ],
        "T-SOC-003": [
            "Reforzar control de acceso perimetral, CCTV con respaldo y rondas de seguridad (ISO 27001 A.7.1).",
            "Implementar inventario trazable de activos críticos y control estricto de contratistas/visitantes.",
        ],
        "T-NAT-001": [
            "Ejecutar limpieza preventiva de drenajes, barreras de contención y bombeo automático en zonas críticas.",
            "Activar alertas hidrometeorológicas tempranas y protocolos de resguardo de equipos eléctricos.",
        ],
        "T-NAT-002": [
            "Realizar inspección sismorresistente, anclaje de maquinaria/estanterías y rutas de evacuación.",
            "Programar simulacros periódicos de sismo y verificar dotación de brigadas de emergencia.",
        ],
        "T-NAT-003": [
            "Instalar instrumentación geotécnica, estabilización de taludes y canalización de escorrentía.",
            "Restringir tránsito en laderas inestables durante lluvias intensas e inspección visual diaria.",
        ],
    }

    CATEGORY_ACTIONS = {
        "Technological": ["Implementar controles técnicos de redundancia, respaldo y monitoreo (ISO/IEC 27001)."],
        "Natural": ["Establecer barreras físicas de mitigación, monitoreo ambiental y respuesta a emergencias."],
        "Social": ["Reforzar capacitación operativa, seguridad física y gestión preventiva del factor humano."],
    }

    def generate(self, risk, control, incident):
        priority = self._priority(risk, control, incident)
        return {
            "risk_code": risk["code"],
            "risk_name": risk["name"],
            "risk_level": risk["level"],
            "risk_score": risk["score"],
            "priority": priority,
            "summary": self._summary(risk, control, incident, priority),
            "recommendations": self._recommendations(risk, control, incident),
            "justification": self._justification(risk, control, incident),
        }

    @staticmethod
    def _priority(risk, control, incident):
        levels = [control.get("recommendation_level"), incident.get("incident_priority")]
        if risk.get("level") == "Critical" or "Urgent" in levels:
            return "Urgent"
        if risk.get("level") == "High" or "High" in levels:
            return "High"
        return "Moderate" if "Moderate" in levels else "Normal"

    def _recommendations(self, risk, control, incident):
        recs = []
        code, category, score = risk.get("code", ""), risk.get("category", ""), risk.get("score", 0)
        if risk.get("level") == "Critical" or score >= 17:
            recs.append(f"Escalamiento inmediato al comité de riesgos (ISO 31000) por exposición crítica ({score}/25) en {code}.")
        recs.extend(self.RISK_ACTIONS.get(code, self.CATEGORY_ACTIONS.get(category, [])))

        total_ctrl = control.get("total_controls", 0)
        avg_eff = float(control.get("average_effectiveness", 0.0))
        admin_ctrl = control.get("administrative_controls", 0)
        if total_ctrl == 0:
            recs.append(f"Asignar e implementar al menos un control técnico o de ingeniería vinculado a {code} (0 asociados).")
        elif control.get("control_gap") or avg_eff < 70:
            recs.append(f"Cerrar la brecha elevando la eficacia promedio de controles ({avg_eff:.0f}%) por encima del 70%.")
        if admin_ctrl > 0:
            recs.append(f"Complementar los {admin_ctrl} controles administrativos con controles de ingeniería.")

        open_inc, high_inc = incident.get("open_incidents", 0), incident.get("high_severity_incidents", 0)
        if high_inc > 0 or open_inc > 0:
            recs.append(f"Ejecutar análisis de causa raíz y cerrar {open_inc} incidentes abiertos ({high_inc} críticos/altos) en {code}.")
        return recs or [f"Mantener monitoreo periódico sobre {code} y auditar sus controles."]

    @staticmethod
    def _justification(risk, control, incident):
        just = [f"[RiskAnalysisAgent] Categoría {risk.get('category')}, nivel {risk.get('level')} (Score {risk.get('score')}/25: P={risk.get('probability')}×I={risk.get('impact')})."]
        tc, eff = control.get("total_controls", 0), float(control.get("average_effectiveness", 0.0))
        just.append(
            f"[ControlAnalysisAgent] {'Brecha detectada' if control.get('control_gap') else 'Cobertura aceptable'} ({tc} controles, eficacia {eff:.0f}%)."
        )
        ti, oi, hi = incident.get("total_incidents", 0), incident.get("open_incidents", 0), incident.get("high_severity_incidents", 0)
        just.append(
            f"[IncidentAnalysisAgent] {ti} incidentes ({oi} abiertos, {hi} alta severidad)." if ti > 0
            else "[IncidentAnalysisAgent] Sin incidentes históricos asociados."
        )
        return just

    @staticmethod
    def _summary(risk, control, incident, priority):
        return (
            f"Decisión coordinada ({priority}) para {risk.get('code')} — {risk.get('name')} (Score {risk.get('score')}/25): "
            f"cruce de {control.get('total_controls', 0)} controles y {incident.get('open_incidents', 0)} incidentes abiertos."
        )
