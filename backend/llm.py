import os

from dotenv import load_dotenv
from google import genai

load_dotenv()

MODEL = "gemini-3.5-flash"


_client = None


def get_client():
    global _client
    if _client is None:
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY is missing. Add it to the .env file.")
        _client = genai.Client(api_key=api_key)
    return _client


def ask_llm(prompt: str) -> str:
    """Send a prompt to Gemini and return its reply as text."""
    response = get_client().models.generate_content(model=MODEL, contents=prompt)
    return response.text


if __name__ == "__main__":
    print(ask_llm("Say hello in one short sentence."))