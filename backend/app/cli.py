from __future__ import annotations

import argparse

from .database import Base, SessionLocal, engine
from .seed import seed_database


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    print("[OK] MOTRÉVA database initialized and seeded.")


def main() -> None:
    parser = argparse.ArgumentParser(description="MOTRÉVA Backend CLI")
    parser.add_argument("command", choices=["init-db", "seed"])
    args = parser.parse_args()
    if args.command in ("init-db", "seed"):
        init_db()


if __name__ == "__main__":
    main()
