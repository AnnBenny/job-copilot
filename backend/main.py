import logging
import sqlite3
from pathlib import Path
from fastapi.staticfiles import StaticFiles
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend import tracker

from backend.analyzer import analyze
from backend.cv_parser import extract_text_from_pdf
from backend.writer import write_application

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

app.include_router(tracker.router)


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
tracker.create_tables()


# Find a saved CV's text by its id
def get_cv_text(cv_id: int) -> str:
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT text FROM cvs WHERE id = ?", (cv_id,)
        ).fetchone()
    finally:
        conn.close()

    if row is None:
        raise HTTPException(status_code=404, detail="CV not found.")
    return row[0]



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


# Match score and skills
@app.post("/analyze")
def analyze_cv(request: AnalyzeRequest):
    cv_text = get_cv_text(request.cv_id)

    try:
        return analyze(cv_text, request.job_description)
    except Exception:
        logger.exception("Analysis failed")
        raise HTTPException(
            status_code=502,
            detail="The AI service failed. Please try again in a moment.",
        )


# Tailored CV bullets and cover letter
@app.post("/generate")
def generate_application(request: AnalyzeRequest):
    cv_text = get_cv_text(request.cv_id)

    try:
        return write_application(cv_text, request.job_description)
    except Exception:
        logger.exception("Writing the application failed")
        raise HTTPException(
            status_code=502,
            detail="The AI service failed. Please try again in a moment.",
        )


FRONTEND_DIR = Path(__file__).parent.parent / "frontend" / "dist"
if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")