import os
import pytest
from app.core.extractor import extract_text, ExtractionError, validate_file_signature

def test_extract_txt(samples_dir):
    txt_path = os.path.join(samples_dir, "resume_05_devops.txt")
    with open(txt_path, "rb") as f:
        content = f.read()

    text = extract_text(content, "resume_05_devops.txt")
    assert "Priya Sharma" in text
    assert "Kubernetes" in text
    assert "Terraform" in text

def test_extract_docx(samples_dir):
    docx_path = os.path.join(samples_dir, "resume_03_fullstack.docx")
    with open(docx_path, "rb") as f:
        content = f.read()

    text = extract_text(content, "resume_03_fullstack.docx")
    assert "Elena Rostova" in text
    assert "ASP.NET" in text
    assert "TypeScript" in text

def test_extract_pdf_single_column(samples_dir):
    pdf_path = os.path.join(samples_dir, "resume_01_frontend.pdf")
    with open(pdf_path, "rb") as f:
        content = f.read()

    text = extract_text(content, "resume_01_frontend.pdf")
    assert "Sarah Chen" in text
    assert "React" in text
    assert "Tailwind CSS" in text

def test_extract_pdf_two_column_reading_order(samples_dir):
    """
    Verifies that in a two-column PDF, the left column (Skills & Education)
    is read top-to-bottom and appears before the right column (Summary & Experience).
    """
    pdf_path = os.path.join(samples_dir, "resume_02_backend_twocolumn.pdf")
    with open(pdf_path, "rb") as f:
        content = f.read()

    text = extract_text(content, "resume_02_backend_twocolumn.pdf")
    assert "Marcus Vance" in text
    assert "Technical Skills" in text
    assert "Professional Summary" in text

    # Verify column-aware ordering:
    # Left column heading "Technical Skills" must appear before right column heading "Work Experience"
    skills_pos = text.find("Technical Skills")
    exp_pos = text.find("Work Experience")
    assert skills_pos != -1
    assert exp_pos != -1
    assert skills_pos < exp_pos, "Column-aware ordering should read left column before right column content"

def test_corrupt_pdf_returns_error_code(samples_dir):
    corrupt_path = os.path.join(samples_dir, "resume_10_corrupt_file.pdf")
    with open(corrupt_path, "rb") as f:
        content = f.read()

    with pytest.raises(ExtractionError) as exc_info:
        extract_text(content, "resume_10_corrupt_file.pdf")

    assert exc_info.value.code == "CORRUPT_FILE"

def test_empty_scanned_pdf_returns_no_text_found():
    # Construct a valid minimal 1-page PDF with no text elements
    import pymupdf as fitz
    doc = fitz.open()
    doc.new_page()
    pdf_bytes = doc.tobytes()

    with pytest.raises(ExtractionError) as exc_info:
        extract_text(pdf_bytes, "blank.pdf")

    assert exc_info.value.code == "NO_TEXT_FOUND"

def test_file_signature_validation():
    # Valid PDF magic bytes
    assert validate_file_signature(b"%PDF-1.4...", "test.pdf") == "pdf"
    # Valid DOCX magic bytes (ZIP header)
    assert validate_file_signature(b"PK\x03\x04...", "test.docx") == "docx"
    # Valid TXT
    assert validate_file_signature(b"Hello world plain text", "test.txt") == "txt"

    # Invalid file type
    with pytest.raises(ExtractionError) as exc_info:
        validate_file_signature(b"\x7FELF\x02\x01\x01\x00...", "malware.exe")
    assert exc_info.value.code == "INVALID_FILE_TYPE"

def test_file_size_limit():
    large_bytes = b"A" * (5 * 1024 * 1024 + 10)
    with pytest.raises(ExtractionError) as exc_info:
        validate_file_signature(large_bytes, "large.txt")
    assert exc_info.value.code == "FILE_TOO_LARGE"

