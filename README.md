# AI Job Application Copilot

## The idea

Applying for jobs means reading a job description, working out how well your CV fits, and then rewriting your CV and cover letter for each role. This app helps with that preparation.

You upload your CV (PDF) and paste a job description. The app then:

- shows a **match score** and lists the skills you have and the skills you are missing
- writes **tailored CV bullet points and a cover letter**, using only facts from your CV
- keeps an **application tracker** with the company, role, link, deadline, status and notes for each job

The app does not apply for jobs or submit anything for you. You review the results and apply on the employer's own site. Always read and edit AI-written text before you use it.

## Technologies used

| Part | Technology |
|---|---|
| Frontend | React (JavaScript) with Vite |
| Backend | Python, FastAPI, Uvicorn |
| Database | SQLite |
| PDF reading | pypdf |
| AI | Google Gemini API (`google-genai`) |
| Configuration | python-dotenv (`.env` file) |

## How to run it

### Prerequisites

- Python 3.10 or newer
- Node.js 20 or newer (includes npm)
- Git
- A free Google Gemini API key from [Google AI Studio](https://aistudio.google.com)

### 1. Start the backend

Create and activate a virtual environment:

```bash
python -m venv venv

# Windows (PowerShell)
venv\Scripts\activate

# macOS / Linux
source venv/bin/activate
```

Install the packages:

```bash
pip install -r requirements.txt
```

Create a file named `.env` in the project root (next to `requirements.txt`) and add your Gemini API key to it as `GEMINI_API_KEY`.

Start the server from the project root:

```bash
uvicorn backend.main:app --reload
```

The backend runs at `http://127.0.0.1:8000`.

### 2. Start the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 3. Try it

Choose a CV, paste a job description, and click **Analyze**. To test without a real CV, use the fake files in `sample_data/`.
