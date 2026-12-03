import pytest
from pydantic import ValidationError
from app.schemas import ControlCreate, ControlUpdate

BASE = dict(code="CTRL-100", name="MFA")


def test_new_fields_accepted():
    c = ControlCreate(**BASE, owner="Líder de Seguridad", control_class="Preventive",
                      hierarchy_rank=3, implementation_date="2026-11-01", effectiveness=85)
    assert c.hierarchy_rank == 3 and c.implementation_date.year == 2026


@pytest.mark.parametrize("bad", [
    dict(control_class="Otro"), dict(hierarchy_rank=0), dict(hierarchy_rank=6),
    dict(effectiveness=101), dict(implementation_date="no-es-fecha")])
def test_invalid_values_rejected(bad):
    with pytest.raises(ValidationError):
        ControlCreate(**BASE, **bad)


def test_update_allows_partial():
    assert ControlUpdate(owner="Oficial SST").owner == "Oficial SST"
