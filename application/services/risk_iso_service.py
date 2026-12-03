from sqlalchemy.orm import Session
from app.models import Risk, ISOControl, RiskISOControl, Control
from semantic.sync import synchronize_knowledge_graph


class RiskISOService:

    @staticmethod
    def _sync_operational_control(
        db: Session,
        risk: Risk,
        iso_control: ISOControl,
        treatment_status: str,
        notes: str | None = None,
    ):
        op_code = f"ISO-{iso_control.code}"
        eff_map = {
            "Implemented": 100.0,
            "Accepted": 80.0,
            "In Progress": 50.0,
            "Planned": 25.0,
        }
        effectiveness = eff_map.get(treatment_status, 50.0)
        description = (
            f"[ISO/IEC 27001 {iso_control.code}] {iso_control.description or iso_control.name}"
            + (f" | {notes}" if notes else "")
        )

        existing_ctrl = (
            db.query(Control)
            .filter(Control.code == op_code)
            .first()
        )
        if existing_ctrl:
            existing_ctrl.name = f"{iso_control.code} — {iso_control.name}"
            existing_ctrl.control_type = iso_control.category or "Technological"
            existing_ctrl.effectiveness = effectiveness
            existing_ctrl.description = description
            if risk not in existing_ctrl.risks:
                existing_ctrl.risks.append(risk)
        else:
            new_ctrl = Control(
                code=op_code,
                name=f"{iso_control.code} — {iso_control.name}",
                description=description,
                control_type=iso_control.category or "Technological",
                effectiveness=effectiveness,
                status="Active",
            )
            new_ctrl.risks.append(risk)
            db.add(new_ctrl)
        db.commit()
        try:
            synchronize_knowledge_graph()
        except Exception:
            pass

    @staticmethod
    def _remove_operational_control(db: Session, risk: Risk, iso_control: ISOControl):
        op_code = f"ISO-{iso_control.code}"
        existing_ctrl = (
            db.query(Control)
            .filter(Control.code == op_code, Control.risk_id == risk.id)
            .first()
        )
        if existing_ctrl:
            db.delete(existing_ctrl)
            db.commit()
        try:
            synchronize_knowledge_graph()
        except Exception:
            pass

    @staticmethod
    def get_links(db: Session, risk_code: str):
        risk = db.query(Risk).filter(Risk.code == risk_code).first()
        if not risk:
            return None, []
        links = (
            db.query(RiskISOControl)
            .filter(RiskISOControl.risk_id == risk.id)
            .all()
        )
        return risk, links

    @staticmethod
    def create_link(
        db: Session,
        risk_code: str,
        iso_control_code: str,
        treatment_status: str = "Planned",
        notes: str | None = None,
    ):
        risk = db.query(Risk).filter(Risk.code == risk_code).first()
        if not risk:
            return None, "risk_not_found"

        control = db.query(ISOControl).filter(ISOControl.code == iso_control_code).first()
        if not control:
            return None, "iso_control_not_found"

        existing = (
            db.query(RiskISOControl)
            .filter(
                RiskISOControl.risk_id == risk.id,
                RiskISOControl.iso_control_id == control.id,
            )
            .first()
        )
        if existing:
            return existing, "already_exists"

        link = RiskISOControl(
            risk_id=risk.id,
            iso_control_id=control.id,
            treatment_status=treatment_status,
            notes=notes,
        )
        db.add(link)
        db.commit()
        db.refresh(link)

        RiskISOService._sync_operational_control(
            db, risk, control, treatment_status, notes
        )
        return link, "created"

    @staticmethod
    def delete_link(db: Session, risk_code: str, iso_control_code: str):
        risk = db.query(Risk).filter(Risk.code == risk_code).first()
        if not risk:
            return None, "risk_not_found"

        control = db.query(ISOControl).filter(ISOControl.code == iso_control_code).first()
        if not control:
            return None, "iso_control_not_found"

        link = (
            db.query(RiskISOControl)
            .filter(
                RiskISOControl.risk_id == risk.id,
                RiskISOControl.iso_control_id == control.id,
            )
            .first()
        )
        if not link:
            return None, "link_not_found"

        db.delete(link)
        db.commit()

        RiskISOService._remove_operational_control(db, risk, control)
        return link, "deleted"

    @staticmethod
    def update_link(
        db: Session,
        risk_code: str,
        iso_control_code: str,
        treatment_status: str = "Planned",
        notes: str | None = None,
    ):
        risk = db.query(Risk).filter(Risk.code == risk_code).first()
        if not risk:
            return None, "risk_not_found"

        control = db.query(ISOControl).filter(ISOControl.code == iso_control_code).first()
        if not control:
            return None, "iso_control_not_found"

        link = (
            db.query(RiskISOControl)
            .filter(
                RiskISOControl.risk_id == risk.id,
                RiskISOControl.iso_control_id == control.id,
            )
            .first()
        )
        if not link:
            return None, "link_not_found"

        link.treatment_status = treatment_status
        link.notes = notes
        db.commit()
        db.refresh(link)

        RiskISOService._sync_operational_control(
            db, risk, control, treatment_status, notes
        )
        return link, "updated"
