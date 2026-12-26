"""SSE (Server-Sent Events) ayrıştırıcı."""

from __future__ import annotations

import json
from typing import AsyncIterator, Iterator, List, Optional

import httpx

from .models import StreamEvent


class _Parser:
    def __init__(self) -> None:
        self.event = ""
        self.data: List[str] = []

    def feed(self, line: str) -> Optional[StreamEvent]:
        if line.startswith("event:"):
            self.event = line[6:].strip()
        elif line.startswith("data:"):
            self.data.append(line[5:].strip())
        elif not line.strip() and self.data:
            ad, veri, self.event, self.data = self.event, "\n".join(self.data), "", []
            try:
                yuk = json.loads(veri)
            except ValueError:
                return StreamEvent(type=ad or "token", token=veri)
            return StreamEvent.model_validate({**yuk, "type": ad or yuk.get("type", "unknown")})
        return None  # ':' ile başlayan kalp atışı satırları yok sayılır


def iter_sse(response: httpx.Response) -> Iterator[StreamEvent]:
    p = _Parser()
    for line in response.iter_lines():
        e = p.feed(line)
        if e is not None:
            yield e


async def aiter_sse(response: httpx.Response) -> AsyncIterator[StreamEvent]:
    p = _Parser()
    async for line in response.aiter_lines():
        e = p.feed(line)
        if e is not None:
            yield e
