from typing import Dict, List, Any
from infrastructure.semantic.rdf_storage import RDFStorage

class SemanticService:
    def __init__(self, storage_path: str = "data/riskguard.ttl"):
        self.storage = RDFStorage(storage_path)

    def get_critical_risks(self) -> List[Dict[str, Any]]:
        query = """
        PREFIX rg: <http://riskguard.org/ontology#>
        SELECT ?code ?name ?score ?level
        WHERE {
            ?risk a rg:Risk ;
                  rg:code ?code ;
                  rg:name ?name ;
                  rg:riskLevel "Critical" .
            OPTIONAL { ?risk rg:riskScore ?score }
        }
        """
        return self.storage.query(query)

    def get_risk_traceability(self, risk_code: str) -> List[Dict[str, Any]]:
        """Recupera trazabilidad completa: Riesgo -> Área -> Proceso -> Causa -> Control -> Incidente -> Ubicación."""
        query = f"""
        PREFIX rg: <http://riskguard.org/ontology#>
        SELECT ?riskName ?areaName ?processName ?causeDescription ?controlName ?incidentCode ?locationName
        WHERE {{
            ?risk a rg:Risk ;
                  rg:code "{risk_code}" ;
                  rg:name ?riskName .
            OPTIONAL {{ ?risk rg:belongsToArea/rg:name ?areaName }}
            OPTIONAL {{ ?risk rg:belongsToProcess/rg:name ?processName }}
            OPTIONAL {{ ?risk rg:hasCause/rg:description ?causeDescription }}
            OPTIONAL {{ ?risk rg:hasControl/rg:name ?controlName }}
            OPTIONAL {{ ?risk rg:hasIncident/rg:code ?incidentCode }}
            OPTIONAL {{ ?risk rg:locatedIn/rg:name ?locationName }}
        }}
        """
        return self.storage.query(query)
