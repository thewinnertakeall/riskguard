#!/usr/bin/env python3
"""
RiskGuard - CLI Interactivo para Consultas RDF Semánticas
Ubicación: cli.py
"""

import json
import sys
from application.services.semantic_service import SemanticService

def print_header():
    print("\n" + "="*70)
    print("         RISKGUARD - CONSOLA DE CONSULTA SEMÁNTICA (RDF)")
    print("="*70)

def main():
    service = SemanticService("data/riskguard.ttl")
    
    try:
        while True:
            print_header()
            print(" 1. Listar Riesgos Críticos")
            print(" 2. Consultar Trazabilidad 360° por Código de Riesgo")
            print(" 3. Ver Estadísticas del Triplestore (RDFStorage)")
            print(" 0. Salir")
            print("-" * 70)
            
            option = input("Selecciona una opción [0-3]: ").strip()
            
            if option == "1":
                print("\n--- CONSULTANDO RIESGOS CRÍTICOS ---")
                risks = service.get_critical_risks()
                if risks:
                    print(json.dumps(risks, indent=2, ensure_ascii=False))
                else:
                    print("No se encontraron riesgos críticos.")
                    
            elif option == "2":
                risk_code = input("\nIngresa el código del riesgo (ej. RISK-001, T-NAT-001): ").strip().upper()
                if risk_code:
                    print(f"\n--- TRAZABILIDAD PARA {risk_code} ---")
                    trace = service.get_risk_traceability(risk_code)
                    if trace:
                        print(json.dumps(trace, indent=2, ensure_ascii=False))
                    else:
                        print(f"No se encontró trazabilidad para el riesgo '{risk_code}'.")
                else:
                    print("Código inválido.")
                    
            elif option == "3":
                print("\n--- ESTADÍSTICAS DEL TRIPLESTORE ---")
                stats = service.storage.stats()
                print(json.dumps(stats, indent=2, ensure_ascii=False))
                
            elif option == "0":
                print("\n¡Saliendo de la CLI de RiskGuard!")
                sys.exit(0)
                
            else:
                print("\nOpción no válida. Intenta de nuevo.")
                
            input("\nPresiona ENTER para continuar...")

    except (KeyboardInterrupt, EOFError):
        print("\n\n[!] Ejecución cancelada por el usuario. Salida limpia de RiskGuard.")
        sys.exit(0)

if __name__ == "__main__":
    main()
