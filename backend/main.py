
import sqlite3
import logging
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from pydantic import BaseModel

from backend.analyzer import analyze

from backend.cv_parser import extract_text_from_pdf


# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Database path
DB_PATH = Path(__file__).parent / "copilot.db"

app = FastAPI(title="Job Copilot API")

class AnalyzeRequest(BaseModel):
    cv_id: int
    job_description: str


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)


# Database connection
def get_connection():
    return sqlite3.connect(DB_PATH, timeout=30)


# Create database tables
def create_tables():
    conn = get_connection()

    try:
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
        logger.info("Database tables created successfully")

    finally:
        conn.close()


create_tables()


# Home route
@app.get("/")
def home():
    return {"message": "Backend is running"}


# Upload CV route
@app.post("/upload-cv")
def upload_cv(file: UploadFile = File(...)):

    logger.info("1. Upload request received")

    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a PDF file.",
        )

    logger.info("2. PDF validation passed: %s", file.filename)

    try:
        logger.info("3. Starting PDF text extraction")

        text = extract_text_from_pdf(file.file)

        logger.info("4. PDF extraction completed")

    except Exception:
        logger.exception("PDF extraction failed")

        raise HTTPException(
            status_code=400,
            detail="This PDF could not be read.",
        )

    if not text or not text.strip():
        logger.warning("PDF contains no extractable text")

        raise HTTPException(
            status_code=400,
            detail="No text found in this PDF.",
        )

    logger.info("5. Extracted %s characters", len(text))

    conn = None

    try:
        logger.info("6. Saving CV to database")

        conn = get_connection()

        cursor = conn.execute(
            "INSERT INTO cvs (filename, text) VALUES (?, ?)",
            (file.filename, text),
        )

        conn.commit()

        cv_id = cursor.lastrowid

        logger.info("7. CV saved successfully with ID %s", cv_id)

        return {
            "success": True,
            "message": "CV uploaded successfully",
            "id": cv_id,
            "filename": file.filename,
            "characters": len(text),
            "preview": text[:200],
        }

    except sqlite3.Error:
        logger.exception("Database error during CV upload")

        raise HTTPException(
            status_code=500,
            detail="Failed to save CV to database.",
        )

    finally:
        if conn:
            conn.close()

        file.file.close()


# List uploaded CVs
@app.get("/cvs")
def list_cvs():

    logger.info("Fetching uploaded CVs")

    conn = get_connection()

    try:
        rows = conn.execute(
            """
            SELECT id, filename, uploaded_at, LENGTH(text)
            FROM cvs
            ORDER BY id DESC
            """
        ).fetchall()

        return [
            {
                "id": r[0],
                "filename": r[1],
                "uploaded_at": r[2],
                "characters": r[3],
            }
            for r in rows
        ]

    finally:
        conn.close()

@app.post("/analyze")
def analyze_cv(request: AnalyzeRequest):
    conn = get_connection()
    row = conn.execute(
        "SELECT text FROM cvs WHERE id = ?", (request.cv_id,)
    ).fetchone()
    conn.close()

    if row is None:
        raise HTTPException(status_code=404, detail="CV not found.")

    try:
        return analyze(row[0], request.job_description)
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="The AI service failed. Please try again in a moment.",
        )