"""python -m unittest discover -s sdk/python/tests   (ağ gerekmez, yerel sahte sunucu)"""

import asyncio
import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import maarifx as m

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 20
SON = []


class Sahte(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def yanit(self, kod, govde, tur="application/json"):
        b = govde.encode() if isinstance(govde, str) else json.dumps(govde).encode()
        self.send_response(kod)
        self.send_header("Content-Type", tur)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.path.startswith("/v1/solve/"):
            return self.yanit(200, {"requestId": "r1", "status": "completed", "drawn": True, "view_url": "https://x/v", "inline_url": "https://x/i"})
        self.yanit(200, {"today": {"requests": 2}, "limits": {"daily": 100}, "questions": {"limit": 500, "used": 12, "remaining": 488}, "balance_usd": 1.5})

    def do_DELETE(self):
        SON.append(self.path)
        self.yanit(200, {"success": True})

    def do_POST(self):
        g = self.rfile.read(int(self.headers["Content-Length"]))
        SON.append(g)
        if self.headers["X-API-Key"] == "dolu":
            return self.yanit(429, {"error": "Limit", "rateLimit": {"used": 5, "limit": 5}})
        if b'name="async"\r\n\r\ntrue' in g:
            return self.yanit(202, {"requestId": "r1", "status": "processing", "inline_url": "https://x/i"})
        olaylar = [("accepted", {"requestId": "r1", "inline_url": "https://x/i"}), ("status", {"message": "progress", "percent": 40}), ("token", {"token": "a: b"}), ("complete", {"requestId": "r1", "text": "a: b", "usage": {"input_tokens": 1, "output_tokens": 2}})]
        self.yanit(200, ": heartbeat\n\n" + "".join(f"event: {a}\ndata: {json.dumps(v)}\n\n" for a, v in olaylar), "text/event-stream")


class Testler(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s = ThreadingHTTPServer(("127.0.0.1", 0), Sahte)
        threading.Thread(target=cls.s.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{cls.s.server_port}"
        cls.c = m.MaarifX("k", base_url=cls.url)

    @classmethod
    def tearDownClass(cls):
        cls.c.close()
        cls.s.shutdown()
        cls.s.server_close()

    def test_alanlar_sunucunun_adlariyla_gider(self):
        r = self.c.start(PNG, class_level="tyt", detail_level=5, model="3.0-max")
        self.assertEqual((r.request_id, r.status, r.inline_url), ("r1", "processing", "https://x/i"))
        for parca in (b'name="detailLevel"\r\n\r\n5', b'name="classLevel"\r\n\r\nTYT', b'name="model"\r\n\r\n3.0-max', b"Content-Type: image/png"):
            self.assertIn(parca, SON[-1])

    def test_sinif_denetimi(self):
        for v in (None, "7", "11"):
            with self.assertRaises(m.ValidationError):
                self.c.solve(PNG, class_level=v)

    def test_akis(self):
        e = list(self.c.solve_stream(PNG, draw_on_image=False))
        self.assertEqual([x.type for x in e], ["accepted", "status", "token", "complete"])
        self.assertEqual((e[0].inline_url, e[1].percent, e[2].token, e[3].usage.output_tokens), ("https://x/i", 40, "a: b", 2))

    def test_akista_hata_turu(self):
        with self.assertRaises(m.RateLimitError) as h:
            list(m.MaarifX("dolu", base_url=self.url).solve_stream(PNG, draw_on_image=False))
        self.assertEqual((h.exception.used, h.exception.limit), (5, 5))

    def test_yol_parcasi_kacirilir(self):
        self.c.delete_user("okul/ali 1")
        self.assertEqual(SON[-1], "/v1/users/okul%2Fali%201")

    def test_durum_ve_kullanim(self):
        self.assertTrue(self.c.get_solve("r1").drawn)
        self.assertEqual(self.c.get_usage().balance_usd, 1.5)
        self.assertEqual(self.c.get_usage().questions.remaining, 488)

    def test_async(self):
        async def kos():
            async with m.AsyncMaarifX("k", base_url=self.url) as c:
                return [e.type async for e in c.solve_stream(PNG, draw_on_image=False)]
        self.assertEqual(asyncio.run(kos())[-1], "complete")


if __name__ == "__main__":
    unittest.main()
