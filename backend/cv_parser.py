from pypdf import PdfReader


def extract_text_from_pdf(file) -> str:
    """Read a PDF (a file path or an uploaded file) and return its text."""
    reader = PdfReader(file)
    pages_text = []
    for page in reader.pages:
        text = page.extract_text() or ""
        pages_text.append(text)
    return "\n".join(pages_text)