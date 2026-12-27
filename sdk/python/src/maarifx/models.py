"""MaarifX SDK veri modelleri."""

from __future__ import annotations

from typing import Any, Dict, Optional

from pydantic import BaseModel, ConfigDict, Field


class _Model(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")


class Usage(_Model):
    input_tokens: int = 0
    output_tokens: int = 0


class SolveResult(_Model):
    """Çözüm ya da (background=True / start) süren iş.

    status: processing, completed, failed.
    """

    request_id: str = Field(default="", alias="requestId")
    status: str = "completed"
    text: Optional[str] = None
    #: Çizim yapıldı mı? draw_on_image=True olsa da soru çizim gerektirmediyse False olur ve text dolar.
    drawn: Optional[bool] = None
    subject: Optional[str] = None
    #: Biten çözümün tam ekran oynatıcısı (1 saat geçerli).
    view_url: Optional[str] = None
    #: Çözülürken izlenen tam ekran oynatıcı.
    live_url: Optional[str] = None
    #: Sayfadaki sorunun üstünde çizmek için maarifx-yerinde.js'e verilen adres.
    inline_url: Optional[str] = None
    error: Optional[str] = None
    usage: Usage = Usage()


class StreamEvent(_Model):
    """type: accepted, status, token, thinking, thinking_done, complete, error."""

    type: str
    request_id: Optional[str] = Field(default=None, alias="requestId")
    token: Optional[str] = None
    text: Optional[str] = None
    drawn: Optional[bool] = None
    #: status olayında: classifying, progress, rendering. error olayında hata metni.
    message: Optional[str] = None
    subject: Optional[str] = None
    percent: Optional[float] = None
    step: Optional[int] = None
    view_url: Optional[str] = None
    live_url: Optional[str] = None
    inline_url: Optional[str] = None
    usage: Optional[Usage] = None


class SubUser(_Model):
    sub_user_id: str = ""
    external_id: str = ""
    #: Yalnız kayıt anında döner; saklayın.
    token: Optional[str] = None
    display_name: Optional[str] = None
    email: Optional[str] = None
    daily_limit: Optional[int] = None
    is_active: Optional[bool] = None


class UsagePeriod(_Model):
    requests: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    cost_usd: float = 0.0


class QuestionQuota(_Model):
    """Anahtarın toplam soru hakkı. limit None ise sınırsızdır."""

    limit: Optional[int] = None
    used: int = 0
    remaining: Optional[int] = None


class UsageStats(_Model):
    today: UsagePeriod = UsagePeriod()
    this_month: UsagePeriod = UsagePeriod()
    limits: Dict[str, Any] = {}
    questions: QuestionQuota = QuestionQuota()
    #: Yalnız soru hakkı tanımlanmamış istek bazlı anahtarlarda.
    balance_usd: Optional[float] = None


class ViewResult(_Model):
    view_url: str = ""
    inline_url: Optional[str] = None
    expires_in: Optional[int] = None
    expires_at: Optional[str] = None
