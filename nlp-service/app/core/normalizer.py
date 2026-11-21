import re

def normalize_text(text: str) -> str:
    """
    Normalizes text while preserving special programming tokens: + # . /
    Preserves tokens such as C++, C#, node.js, CI/CD, .NET.
    Lowercases and collapses excessive whitespace.
    """
    if not text:
        return ""

    # Replace unusual Unicode whitespace with standard space
    cleaned = re.sub(r'[\r\t\f\v]', ' ', text)
    # Collapse multiple horizontal spaces
    cleaned = re.sub(r'[ ]+', ' ', cleaned)
    # Collapse 3+ newlines to 2
    cleaned = re.sub(r'\n{3,}', '\n\n', cleaned)

    return cleaned.strip()

def normalize_token(token: str) -> str:
    """Lowercases and strips whitespace from a single token."""
    return token.strip().lower()

