from backend.analyzer import clean_json
from backend.llm import ask_llm

PROMPT = """You are a career coach helping with a job application.
Read the CV and the job description below.
Return ONLY a JSON object with exactly these two keys:
  "bullets": a list of 5 short CV bullet points, rewritten to fit this job
  "cover_letter": a cover letter of about 200 words, with paragraphs separated by blank lines
Use ONLY facts that appear in the CV. Do not invent experience, employers,
numbers or skills. Start each bullet with a strong action verb.
Do not write any explanation or any text outside the JSON.

CV:
{cv}

JOB DESCRIPTION:
{job}
"""


def write_application(cv_text: str, job_text: str) -> dict:
    reply = ask_llm(PROMPT.format(cv=cv_text, job=job_text))
    data = clean_json(reply)
    return {"bullets": data["bullets"], "cover_letter": data["cover_letter"]}