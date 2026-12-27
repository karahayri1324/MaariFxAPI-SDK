"""MaarifX SDK hataları. Hepsi MaarifXError'dan türer."""

from __future__ import annotations

from typing import Optional


class MaarifXError(Exception):
    """Bütün SDK hatalarının tabanı."""

    def __init__(self, message: str, status_code: Optional[int] = None) -> None:
        self.message = message
        self.status_code = status_code
        super().__init__(message)


class ValidationError(MaarifXError):
    """400: istek parametresi hatalı."""

    def __init__(self, message: str = "Geçersiz istek") -> None:
        super().__init__(message, 400)


class AuthenticationError(MaarifXError):
    """401: API anahtarı ya da alt kullanıcı jetonu geçersiz."""

    def __init__(self, message: str = "API anahtarı geçersiz ya da eksik") -> None:
        super().__init__(message, 401)


class InsufficientBalanceError(MaarifXError):
    """402: anahtarın soru hakkı ya da bakiyesi bitti."""

    def __init__(self, message: str = "Yetersiz bakiye") -> None:
        super().__init__(message, 402)


class PermissionDeniedError(MaarifXError):
    """403: anahtar ya da kullanıcı kapalı, kullanıcı sınırı dolu."""

    def __init__(self, message: str = "Yetki yok") -> None:
        super().__init__(message, 403)


class NotFoundError(MaarifXError):
    """404: istek ya da kullanıcı bulunamadı."""

    def __init__(self, message: str = "Bulunamadı") -> None:
        super().__init__(message, 404)


class ConflictError(MaarifXError):
    """409: external_id zaten kayıtlı."""

    def __init__(self, message: str = "Zaten kayıtlı") -> None:
        super().__init__(message, 409)


class RateLimitError(MaarifXError):
    """429: günlük ya da aylık istek sınırı doldu."""

    def __init__(self, message: str = "İstek sınırı doldu", used: Optional[int] = None, limit: Optional[int] = None) -> None:
        super().__init__(message, 429)
        self.used = used
        self.limit = limit


class ProcessingError(MaarifXError):
    """502: çözüm sunucusuna ulaşılamadı."""

    def __init__(self, message: str = "Çözüm sunucusu yanıt vermedi") -> None:
        super().__init__(message, 502)


class TimeoutError(MaarifXError):  # noqa: A001 - 1.x ile uyum
    """İstek zaman aşımına uğradı."""

    def __init__(self, message: str = "Zaman aşımı") -> None:
        super().__init__(message, None)
