"""Senkron ve async istemcinin ortak parçaları."""

from __future__ import annotations

import mimetypes
from pathlib import Path
from typing import IO, Any, Optional, Union
from urllib.parse import quote

import httpx

from .exceptions import (
    AuthenticationError,
    ConflictError,
    InsufficientBalanceError,
    MaarifXError,
    NotFoundError,
    PermissionDeniedError,
    ProcessingError,
    RateLimitError,
    ValidationError,
)

DEFAULT_BASE_URL = "https://api2.ogretimsayfam.com"
DEFAULT_TIMEOUT = 200.0  # sunucu senkron modda en çok 180 sn bekletir

#: Sunucunun kabul ettiği sınıf düzeyleri.
VALID_CLASS_LEVELS = ("8", "9", "10", "TYT", "AYT", "TYT/AYT")

ImageInput = Union[str, bytes, Path, IO[bytes]]


def prepare_image(image: ImageInput) -> tuple[str, bytes, str]:
    """(dosya adı, bayt, içerik türü)"""
    if isinstance(image, (str, Path)):
        path = Path(image)
        name, data = path.name, path.read_bytes()
    elif isinstance(image, bytes):
        name, data = "image.png", image
    else:
        ham = getattr(image, "name", None)
        name, data = (Path(ham).name if isinstance(ham, (str, Path)) else "image.png"), image.read()
    if data[:3] == b"\xff\xd8\xff":
        ct = "image/jpeg"
    elif data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        ct = "image/webp"
    elif data[:8] == b"\x89PNG\r\n\x1a\n":
        ct = "image/png"
    else:
        ct = mimetypes.guess_type(name)[0] or "application/octet-stream"
    return name, data, ct


def solve_request(
    image: ImageInput,
    text: str,
    *,
    draw_on_image: bool,
    class_level: Optional[str],
    detail_level: int,
    model: Optional[str],
    samimiyet: Optional[int],
    student_intro: Optional[str],
    sub_user_token: Optional[str],
    stream: bool = False,
    background: bool = False,
) -> dict[str, Any]:
    """POST /v1/solve için httpx parametreleri."""
    level = str(class_level).upper() if class_level is not None else None
    if draw_on_image and not level:
        raise ValidationError(f"draw_on_image=True iken class_level zorunlu: {', '.join(VALID_CLASS_LEVELS)}")
    if level and level not in VALID_CLASS_LEVELS:
        raise ValidationError(f"class_level geçersiz: {class_level!r}. Geçerli: {', '.join(VALID_CLASS_LEVELS)}")
    fields = {
        "text": text,
        "draw_on_image": str(draw_on_image).lower(),
        "detailLevel": str(detail_level),
        "stream": str(stream).lower(),
        "async": "true" if background else None,
        "classLevel": level,
        "model": model,
        "samimiyet": None if samimiyet is None else str(samimiyet),
        "studentIntro": student_intro,
    }
    return {
        "files": {"image": prepare_image(image)},
        "data": {k: v for k, v in fields.items() if v is not None},
        "headers": {"X-Sub-User-Token": sub_user_token} if sub_user_token else {},
    }


def seg(value: str) -> str:
    """URL yol parçası (external_id içinde / ya da boşluk olabilir)."""
    return quote(str(value), safe="")


_HATALAR = {
    400: ValidationError,
    401: AuthenticationError,
    402: InsufficientBalanceError,
    403: PermissionDeniedError,
    404: NotFoundError,
    409: ConflictError,
    502: ProcessingError,
}


def raise_for_status(response: httpx.Response) -> None:
    """2xx değilse uygun hatayı fırlatır. Akış yanıtında gövde önceden okunmuş olmalı."""
    if response.is_success:
        return
    try:
        body = response.json()
    except ValueError:
        body = {}
    if not isinstance(body, dict):
        body = {}
    message = str(body.get("error") or body.get("message") or response.text or f"HTTP {response.status_code}")
    status = response.status_code
    if status == 429:
        limit = body.get("rateLimit") or {}
        raise RateLimitError(message, used=limit.get("used"), limit=limit.get("limit"))
    if status in _HATALAR:
        raise _HATALAR[status](message)
    raise MaarifXError(message, status_code=status)
