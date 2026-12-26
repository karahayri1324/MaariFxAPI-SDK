"""Async MaarifX istemcisi."""

from __future__ import annotations

import os
from typing import Any, AsyncIterator, List, Optional

import httpx

from ._ortak import DEFAULT_BASE_URL, DEFAULT_TIMEOUT, VALID_CLASS_LEVELS, ImageInput, raise_for_status, seg, solve_request
from .exceptions import AuthenticationError, MaarifXError, TimeoutError
from .models import SolveResult, StreamEvent, SubUser, UsageStats, ViewResult
from .streaming import aiter_sse


class AsyncMaarifX:
    """Async istemci.

    Args:
        api_key: API anahtarı; verilmezse ``MAARIFX_API_KEY`` ortam değişkeni.
        base_url: API adresi.
        timeout: İstek zaman aşımı (sn).
    """

    VALID_CLASS_LEVELS = VALID_CLASS_LEVELS

    def __init__(self, api_key: Optional[str] = None, base_url: str = DEFAULT_BASE_URL, timeout: float = DEFAULT_TIMEOUT) -> None:
        self.api_key = api_key or os.environ.get("MAARIFX_API_KEY", "")
        if not self.api_key:
            raise AuthenticationError("API anahtarı gerekli: api_key verin ya da MAARIFX_API_KEY tanımlayın.")
        self.base_url = base_url.rstrip("/")
        self._client = httpx.AsyncClient(base_url=self.base_url, timeout=timeout, headers={"X-API-Key": self.api_key})

    async def close(self) -> None:
        await self._client.aclose()

    async def __aenter__(self) -> "AsyncMaarifX":
        return self

    async def __aexit__(self, *exc: object) -> None:
        await self.close()

    # ── Soru çözme ──

    async def solve(
        self,
        image: ImageInput,
        text: str = "",
        *,
        draw_on_image: bool = True,
        class_level: Optional[str] = None,
        detail_level: int = 3,
        model: Optional[str] = None,
        samimiyet: Optional[int] = None,
        student_intro: Optional[str] = None,
        sub_user_token: Optional[str] = None,
    ) -> SolveResult:
        """Soruyu gönderir, çözüm bitince döner (en çok 180 sn).

        Args:
            image: Dosya yolu, bayt ya da dosya nesnesi.
            text: Ek yönerge.
            draw_on_image: True ise çözüm çizimli ve sesli oynatılır (view_url, inline_url).
            class_level: "8", "9", "10", "TYT", "AYT", "TYT/AYT". Çizimde zorunlu.
            detail_level: Ayrıntı (1-5).
            model: "3.0" ya da "3.0-max".
            samimiyet: Öğretmenin üslubu (1 resmî … 4 çok samimi).
            student_intro: Öğrencinin kısa tanıtımı.
            sub_user_token: Auth bazlı anahtarda alt kullanıcı jetonu.
        """
        args = solve_request(image, text, draw_on_image=draw_on_image, class_level=class_level, detail_level=detail_level, model=model, samimiyet=samimiyet, student_intro=student_intro, sub_user_token=sub_user_token)
        return SolveResult.model_validate(await self._json("POST", "/v1/solve", **args))

    async def start(
        self,
        image: ImageInput,
        text: str = "",
        *,
        draw_on_image: bool = True,
        class_level: Optional[str] = None,
        detail_level: int = 3,
        model: Optional[str] = None,
        samimiyet: Optional[int] = None,
        student_intro: Optional[str] = None,
        sub_user_token: Optional[str] = None,
    ) -> SolveResult:
        """Soruyu gönderir ve HEMEN döner. Dönen inline_url / live_url ile çözüm çizilirken izlenir."""
        args = solve_request(image, text, draw_on_image=draw_on_image, class_level=class_level, detail_level=detail_level, model=model, samimiyet=samimiyet, student_intro=student_intro, sub_user_token=sub_user_token, background=True)
        return SolveResult.model_validate(await self._json("POST", "/v1/solve", **args))

    async def get_solve(self, request_id: str) -> SolveResult:
        """start() ile gönderilen isteğin durumu ve sonucu."""
        return SolveResult.model_validate(await self._json("GET", f"/v1/solve/{seg(request_id)}"))

    async def solve_stream(
        self,
        image: ImageInput,
        text: str = "",
        *,
        draw_on_image: bool = True,
        class_level: Optional[str] = None,
        detail_level: int = 3,
        model: Optional[str] = None,
        samimiyet: Optional[int] = None,
        student_intro: Optional[str] = None,
        sub_user_token: Optional[str] = None,
    ) -> AsyncIterator[StreamEvent]:
        """Soruyu gönderir, olayları geldikçe verir (metin çözümde token token)."""
        args = solve_request(image, text, draw_on_image=draw_on_image, class_level=class_level, detail_level=detail_level, model=model, samimiyet=samimiyet, student_intro=student_intro, sub_user_token=sub_user_token, stream=True)
        try:
            async with self._client.stream("POST", "/v1/solve", **args) as response:
                if not response.is_success:
                    await response.aread()  # gövde okunmadan hata metni ayrıştırılamaz
                    raise_for_status(response)
                async for event in aiter_sse(response):
                    yield event
        except httpx.TimeoutException as exc:
            raise TimeoutError(str(exc) or "Zaman aşımı") from exc
        except httpx.HTTPError as exc:
            raise MaarifXError(f"Bağlantı hatası: {exc}") from exc

    # ── Alt kullanıcılar (auth bazlı anahtar) ──

    async def register_user(self, external_id: str, display_name: Optional[str] = None, email: Optional[str] = None) -> SubUser:
        """Alt kullanıcı açar. Dönen token bir daha gösterilmez."""
        govde = {"external_id": external_id, "display_name": display_name, "email": email}
        return SubUser.model_validate(await self._json("POST", "/v1/users/register", json={k: v for k, v in govde.items() if v is not None}))

    async def verify_user(self, token: str) -> dict:
        """Alt kullanıcı jetonunu doğrular."""
        return await self._json("POST", "/v1/users/verify", json={"token": token})

    async def list_users(self) -> List[SubUser]:
        """Alt kullanıcıları listeler."""
        veri = await self._json("GET", "/v1/users")
        return [SubUser.model_validate({"sub_user_id": u.get("id", ""), **u}) for u in veri.get("sub_users", [])]

    async def delete_user(self, external_id: str) -> dict:
        """Alt kullanıcıyı kapatır."""
        return await self._json("DELETE", f"/v1/users/{seg(external_id)}")

    # ── Kullanım ve izleme ──

    async def get_usage(self) -> UsageStats:
        """Bugünkü ve bu ayki kullanım, sınırlar, bakiye."""
        return UsageStats.model_validate(await self._json("GET", "/v1/usage"))

    async def get_view_url(self, request_id: str) -> ViewResult:
        """İzleme adreslerini yeniler (adresler 1 saat geçerlidir)."""
        return ViewResult.model_validate(await self._json("GET", f"/v1/view/{seg(request_id)}"))

    async def _json(self, method: str, path: str, **kwargs: Any) -> Any:
        try:
            response = await self._client.request(method, path, **kwargs)
        except httpx.TimeoutException as exc:
            raise TimeoutError(str(exc) or "Zaman aşımı") from exc
        except httpx.HTTPError as exc:
            raise MaarifXError(f"Bağlantı hatası: {exc}") from exc
        raise_for_status(response)
        return response.json()
