"""MaarifX Python SDK: sorunun fotoğrafını gönderin, adım adım çizilen ve anlatılan çözümü alın."""

from ._ortak import VALID_CLASS_LEVELS
from .async_client import AsyncMaarifX
from .client import MaarifX
from .exceptions import (
    AuthenticationError,
    ConflictError,
    InsufficientBalanceError,
    MaarifXError,
    NotFoundError,
    PermissionDeniedError,
    ProcessingError,
    RateLimitError,
    TimeoutError,
    ValidationError,
)
from .models import SolveResult, StreamEvent, SubUser, Usage, UsageStats, ViewResult

__version__ = "2.0.0"

__all__ = [
    "MaarifX", "AsyncMaarifX", "VALID_CLASS_LEVELS",
    "SolveResult", "StreamEvent", "SubUser", "Usage", "UsageStats", "ViewResult",
    "MaarifXError", "ValidationError", "AuthenticationError", "InsufficientBalanceError", "PermissionDeniedError",
    "NotFoundError", "ConflictError", "RateLimitError", "ProcessingError", "TimeoutError",
]
