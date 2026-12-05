"""Upload validation: streaming size limits, magic-byte inspection, and pluggable malware scanning."""
from __future__ import annotations

from pathlib import Path
from typing import Callable

from fastapi import HTTPException, UploadFile, status

MalwareScanner = Callable[[bytes, str, str], None]

EICAR_SIGNATURE = b"X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"

MAGIC_SIGNATURES: dict[str, tuple[bytes, ...]] = {
    ".pdf": (b"%PDF",),
    ".docx": (b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"),
    ".zip": (b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"),
    ".jpg": (b"\xff\xd8\xff",),
    ".jpeg": (b"\xff\xd8\xff",),
    ".png": (b"\x89PNG\r\n\x1a\n",),
}

_active_scanner: MalwareScanner | None = None


def default_malware_scanner(file_bytes: bytes, filename: str, content_type: str) -> None:
    """Default built-in signature hook rejecting known test/malware signatures."""
    if EICAR_SIGNATURE in file_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Uploaded file failed malware scan.",
        )


def register_malware_scanner(scanner: MalwareScanner | None) -> None:
    """Register a custom malware scanner callable (pass None to restore default)."""
    global _active_scanner
    _active_scanner = scanner


def scan_upload_for_malware(file_bytes: bytes, filename: str, content_type: str = "") -> None:
    """Invoke the configured malware scanner hook on uploaded bytes."""
    scanner = _active_scanner or default_malware_scanner
    scanner(file_bytes, filename, content_type)


def validate_magic_bytes(header: bytes, extension: str) -> None:
    """Verify file magic bytes match the allowed extension, raising HTTP 415 otherwise."""
    signatures = MAGIC_SIGNATURES.get(extension.lower())
    if not signatures:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{extension}'.",
        )
    if not any(header.startswith(sig) for sig in signatures):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"File content does not match the '{extension}' file signature.",
        )


async def read_validated_upload(
    file: UploadFile,
    *,
    allowed_extensions: set[str],
    max_bytes: int,
    chunk_size: int = 64 * 1024,
) -> tuple[bytes, str]:
    """
    Validate extension, magic bytes, streaming size limit, and malware scan hook
    without buffering oversized uploads into memory.
    """
    filename = file.filename or ""
    ext = Path(filename).suffix.lower()
    if ext not in allowed_extensions:
        allowed_label = ", ".join(sorted(allowed_extensions))
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{ext}'. Allowed types: {allowed_label}.",
        )

    chunks: list[bytes] = []
    total_bytes = 0
    first_chunk_checked = False

    while True:
        chunk = await file.read(chunk_size)
        if not chunk:
            break
        if not first_chunk_checked:
            validate_magic_bytes(chunk, ext)
            first_chunk_checked = True
        total_bytes += len(chunk)
        if total_bytes > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File size exceeds the {max_bytes // (1024 * 1024)}MB limit.",
            )
        chunks.append(chunk)

    if total_bytes == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is empty.",
        )

    file_bytes = b"".join(chunks)
    scan_upload_for_malware(file_bytes, filename, file.content_type or "")
    return file_bytes, ext
