import sqlite3

from fastapi import FastAPI, File, HTTPException, UploadFile

from backend.cv_parser import extract_text_from_pdf

DB_PATH = "copilot.db"

app = FastAPI()


def get_connection():
    return sqlite3.connect(DB_PATH)


def create_tables():
    conn = get_connection()
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS cvs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL,
            text TEXT NOT NULL,
            uploaded_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
        """
    )
    conn.commit()
    conn.close()


create_tables()


@app.get("/")
def home():
    return {"message": "Backend is running"}


@app.post("/upload-cv")
def upload_cv(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a PDF file.")

    try:
        text = extract_text_from_pdf(file.file)
    except Exception:
        raise HTTPException(status_code=400, detail="This PDF could not be read.")

    if not text.strip():
        raise HTTPException(status_code=400, detail="No text found in this PDF.")

    conn = get_connection()
    cursor = conn.execute(
        "INSERT INTO cvs (filename, text) VALUES (?, ?)",
        (file.filename, text),
    )
    conn.commit()
    cv_id = cursor.lastrowid
    conn.close()

    return {
        "id": cv_id,
        "filename": file.filename,
        "characters": len(text),
        "preview": text[:200],
    }


@app.get("/cvs")
def list_cvs():
    conn = get_connection()
    rows = conn.execute(
        "SELECT id, filename, uploaded_at, LENGTH(text) FROM cvs ORDER BY id DESC"
    ).fetchall()
    conn.close()
    return [
        {"id": r[0], "filename": r[1], "uploaded_at": r[2], "characters": r[3]}
        for r in rows
    ]