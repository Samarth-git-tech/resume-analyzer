import io
import pymupdf as fitz
import docx

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB

class ExtractionError(Exception):
    def __init__(self, code: str, detail: str):
        super().__init__(detail)
        self.code = code
        self.detail = detail

def validate_file_signature(content: bytes, filename: str) -> str:
    """
    Validates file size and magic bytes.
    Returns detected file type: 'pdf', 'docx', or 'txt'.
    """
    if len(content) > MAX_FILE_SIZE:
        raise ExtractionError(
            code="FILE_TOO_LARGE",
            detail=f"File exceeds maximum allowed size of 5 MB ({len(content)} bytes)."
        )

    if len(content) == 0:
        raise ExtractionError(
            code="EMPTY_FILE",
            detail="Uploaded file is empty (0 bytes)."
        )

    # Check magic bytes
    if content.startswith(b"%PDF"):
        return "pdf"

    if content.startswith(b"PK\x03\x04"):
        return "docx"

    # TXT check: non-null bytes and decodable
    if b"\x00" not in content[:1024]:
        try:
            content.decode("utf-8")
            return "txt"
        except UnicodeDecodeError:
            try:
                content.decode("latin-1")
                return "txt"
            except Exception:
                pass

    raise ExtractionError(
        code="INVALID_FILE_TYPE",
        detail="Unsupported or unrecognized file format. Allowed formats: PDF (%PDF), DOCX (PK..), and UTF-8 TXT."
    )

def extract_pdf_column_aware(content: bytes) -> str:
    """
    Extracts text from PDF bytes with column-aware ordering.
    If blocks cluster into two distinct columns with vertical overlap,
    reads left column top-to-bottom, then right column top-to-bottom.
    Otherwise sorts by (y0, x0).
    Raises NO_TEXT_FOUND if no extractable text exists.
    """
    try:
        doc = fitz.open(stream=content, filetype="pdf")
    except Exception as e:
        raise ExtractionError(code="CORRUPT_FILE", detail=f"Corrupt or unreadable PDF: {str(e)}")

    full_text_pages = []

    for page in doc:
        # blocks: list of (x0, y0, x1, y1, text, block_no, block_type)
        blocks = page.get_text("blocks")
        text_blocks = [b for b in blocks if b[6] == 0 and b[4].strip()]

        if not text_blocks:
            continue

        page_width = page.rect.width
        mid_x = page_width / 2.0

        # Classify blocks into left, right, or spanning
        left_blocks = []
        right_blocks = []
        span_blocks = []

        for b in text_blocks:
            x0, y0, x1, y1, text = b[0], b[1], b[2], b[3], b[4]
            # Spans significantly across the middle
            if x0 < (mid_x - 40) and x1 > (mid_x + 40):
                span_blocks.append(b)
            elif x1 <= (mid_x + 30):
                left_blocks.append(b)
            elif x0 >= (mid_x - 30):
                right_blocks.append(b)
            else:
                # Slight overlap: assign to side where majority of width lies
                center_x = (x0 + x1) / 2.0
                if center_x < mid_x:
                    left_blocks.append(b)
                else:
                    right_blocks.append(b)

        # Check for two-column layout:
        # Both columns have multiple blocks and have overlapping vertical ranges
        is_two_column = False
        if len(left_blocks) >= 2 and len(right_blocks) >= 2:
            left_y_min = min(b[1] for b in left_blocks)
            left_y_max = max(b[3] for b in left_blocks)
            right_y_min = min(b[1] for b in right_blocks)
            right_y_max = max(b[3] for b in right_blocks)

            # Check for vertical overlap between left and right column
            overlap_min = max(left_y_min, right_y_min)
            overlap_max = min(left_y_max, right_y_max)
            if overlap_max - overlap_min > 50:  # At least 50 points of vertical overlap
                is_two_column = True

        if is_two_column:
            # Sort header spans (above columns)
            top_spans = [b for b in span_blocks if b[3] <= min(min(b[1] for b in left_blocks), min(b[1] for b in right_blocks)) + 20]
            top_spans.sort(key=lambda b: (b[1], b[0]))

            # Bottom spans (below columns)
            bottom_spans = [b for b in span_blocks if b not in top_spans]
            bottom_spans.sort(key=lambda b: (b[1], b[0]))

            left_blocks.sort(key=lambda b: (b[1], b[0]))
            right_blocks.sort(key=lambda b: (b[1], b[0]))

            ordered_blocks = top_spans + left_blocks + right_blocks + bottom_spans
        else:
            # Standard single-column: sort by vertical position (y0) then horizontal (x0)
            ordered_blocks = sorted(text_blocks, key=lambda b: (b[1], b[0]))

        page_text = "\n".join(b[4].strip() for b in ordered_blocks if b[4].strip())
        if page_text:
            full_text_pages.append(page_text)

    combined_text = "\n\n".join(full_text_pages).strip()

    if not combined_text:
        raise ExtractionError(
            code="NO_TEXT_FOUND",
            detail="No extractable text found in PDF document (possible scanned image or empty document)."
        )

    return combined_text

def extract_docx(content: bytes) -> str:
    """Extracts text paragraphs and table cells from a DOCX file."""
    try:
        doc = docx.Document(io.BytesIO(content))
    except Exception as e:
        raise ExtractionError(code="CORRUPT_FILE", detail=f"Corrupt or unreadable DOCX: {str(e)}")

    paragraphs = []
    for p in doc.paragraphs:
        t = p.text.strip()
        if t:
            paragraphs.append(t)

    # Also extract any table contents
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                paragraphs.append(row_text)

    text = "\n".join(paragraphs).strip()
    if not text:
        raise ExtractionError(code="NO_TEXT_FOUND", detail="No text found inside DOCX document.")

    return text

def extract_txt(content: bytes) -> str:
    """Decodes plain text bytes with error replacement."""
    try:
        text = content.decode("utf-8", errors="ignore").strip()
    except Exception as e:
        raise ExtractionError(code="CORRUPT_FILE", detail=f"Unreadable text file: {str(e)}")

    if not text:
        raise ExtractionError(code="NO_TEXT_FOUND", detail="Text file contains no readable characters.")

    return text

def extract_text(content: bytes, filename: str) -> str:
    """
    Main extraction dispatcher.
    Validates file signature, extracts text, and returns raw cleaned text.
    """
    file_type = validate_file_signature(content, filename)

    if file_type == "pdf":
        return extract_pdf_column_aware(content)
    elif file_type == "docx":
        return extract_docx(content)
    elif file_type == "txt":
        return extract_txt(content)
    else:
        raise ExtractionError(code="INVALID_FILE_TYPE", detail=f"Unsupported file type: {file_type}")

