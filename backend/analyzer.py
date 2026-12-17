import json

from backend.llm import ask_llm

PROMPT = """You are helping with a job application.
Read the CV and the job description below.
Return ONLY a JSON object with exactly these two keys:
  "cv_skills": a list of the technical skills and tools found in the CV
  "job_skills": a list of the technical skills and tools the job asks for
Use short, standard names (for example "Python", "SQL", "React", "Docker").
Do not write any explanation or any text outside the JSON.

CV:
{cv}

JOB DESCRIPTION:
{job}
"""


def clean_json(text: str) -> dict:
    """Turn the model's reply into a Python dictionary."""
    text = text.strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.lower().startswith("json"):
            text = text[4:]
    return json.loads(text.strip())


def analyze(cv_text: str, job_text: str) -> dict:
    reply = ask_llm(PROMPT.format(cv=cv_text, job=job_text))
    data = clean_json(reply)

    cv_skills = {skill.lower() for skill in data["cv_skills"]}
    matched = []
    missing = []
    for skill in data["job_skills"]:
        if skill.lower() in cv_skills:
            matched.append(skill)
        else:
            missing.append(skill)

    total = len(data["job_skills"])
    score = round(100 * len(matched) / total) if total else 0

    return {"score": score, "matched": matched, "missing": missing}


if __name__ == "__main__":
    from backend.cv_parser import extract_text_from_pdf

    cv = extract_text_from_pdf("sample_data/sample_cv.pdf")
    with open("sample_data/sample_job.txt", encoding="utf-8") as f:
        job = f.read()
    print(analyze(cv, job))