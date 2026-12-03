"""Migración aditiva de controls: owner, implementation_date, control_class, hierarchy_rank."""
import shutil, sqlite3
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "data" / "riskguard.db"
COLS = {
    "owner": "VARCHAR(100)",
    "implementation_date": "DATE",
    "control_class": "VARCHAR(20)",
    "hierarchy_rank": "INTEGER",
}
RANKS = (("elimin", 1), ("substitu", 2), ("engineer", 3), ("ingenier", 3),
         ("administrat", 4), ("ppe", 5), ("epp", 5), ("protecci", 5))

backup = ROOT / "data" / "backups" / f"riskguard.db.before-controls-v2-{datetime.now():%Y%m%d-%H%M%S}"
backup.parent.mkdir(exist_ok=True)
shutil.copy2(DB, backup)
print("copia:", backup)

con = sqlite3.connect(DB)
have = {r[1] for r in con.execute("pragma table_info(controls)")}
for name, sqltype in COLS.items():
    if name not in have:
        con.execute(f"alter table controls add column {name} {sqltype}")
        print("agregada:", name)

rows = con.execute("select id, hierarchy_level from controls where hierarchy_rank is null").fetchall()
for cid, level in rows:
    text = (level or "").lower()
    rank = next((r for key, r in RANKS if key in text), None)
    if rank:
        con.execute("update controls set hierarchy_rank=? where id=?", (rank, cid))
        print(f"control {cid}: {level!r} -> nivel {rank}")
con.commit()
print(con.execute("select code, hierarchy_level, hierarchy_rank from controls").fetchall())

