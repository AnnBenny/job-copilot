import sqlite3
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

DB_PATH = Path(__file__).parent / "copilot.db"
STATUSES = ["Saved", "Applied", "Interview", "Offer", "Rejected"]

# Columns added after the first version of the table.
NEW_COLUMNS = {
    "link": "TEXT DEFAULT ''",
    "match_score": "INTEGER",
    "missing_skills": "TEXT DEFAULT ''",
    "bullets": "TEXT DEFAULT ''",
    "cover_letter": "TEXT DEFAULT ''",
}

router = APIRouter()


def get_connection():
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    return conn


def create_tables():
    conn = get_connection()
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS applications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company TEXT NOT NULL,
                role TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Saved',
                deadline TEXT,
                notes TEXT DEFAULT '',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        # If the table already existed, add any columns it does not have yet.
        existing = {row["name"] for row in conn.execute("PRAGMA table_info(applications)")}
        for name, definition in NEW_COLUMNS.items():
            if name not in existing:
                conn.execute(f"ALTER TABLE applications ADD COLUMN {name} {definition}")
        conn.commit()
    finally:
        conn.close()


class ApplicationIn(BaseModel):
    company: str
    role: str
    status: str = "Saved"
    deadline: str | None = None
    notes: str = ""
    link: str = ""
    match_score: int | None = None
    missing_skills: str = ""
    bullets: str = ""
    cover_letter: str = ""


class ApplicationUpdate(BaseModel):
    status: str | None = None
    deadline: str | None = None
    notes: str | None = None


def check_status(status: str):
    if status not in STATUSES:
        raise HTTPException(
            status_code=400,
            detail="Status must be one of: " + ", ".join(STATUSES),
        )


@router.post("/applications")
def add_application(item: ApplicationIn):
    check_status(item.status)
    conn = get_connection()
    try:
        cursor = conn.execute(
            "INSERT INTO applications (company, role, status, deadline, notes, "
            "link, match_score, missing_skills, bullets, cover_letter) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                item.company,
                item.role,
                item.status,
                item.deadline,
                item.notes,
                item.link,
                item.match_score,
                item.missing_skills,
                item.bullets,
                item.cover_letter,
            ),
        )
        conn.commit()
        return {"id": cursor.lastrowid, **item.model_dump()}
    finally:
        conn.close()


@router.get("/applications")
def list_applications():
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT * FROM applications ORDER BY id DESC"
        ).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


@router.patch("/applications/{app_id}")
def update_application(app_id: int, item: ApplicationUpdate):
    if item.status is not None:
        check_status(item.status)
    conn = get_connection()
    try:
        cursor = conn.execute(
            "UPDATE applications SET "
            "status = COALESCE(?, status), "
            "deadline = COALESCE(?, deadline), "
            "notes = COALESCE(?, notes) "
            "WHERE id = ?",
            (item.status, item.deadline, item.notes, app_id),
        )
        conn.commit()
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Application not found.")
        return {"updated": app_id}
    finally:
        conn.close()


@router.delete("/applications/{app_id}")
def delete_application(app_id: int):
    conn = get_connection()
    try:
        cursor = conn.execute("DELETE FROM applications WHERE id = ?", (app_id,))
        conn.commit()
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Application not found.")
        return {"deleted": app_id}
    finally:
        conn.close()