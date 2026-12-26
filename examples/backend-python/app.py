"""Dağıtıcı sunucu örneği (auth bazlı anahtar, mfx_auth_...). Her öğrenciye MaarifX'te bir alt kullanıcı açılır.

cp .env.example .env  →  pip install -r requirements.txt  →  python app.py
"""

import json
import os
import sqlite3
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, Response, g, jsonify, request
from maarifx import MaarifX, MaarifXError
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv()
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 20 * 1024 * 1024
client = MaarifX(base_url=os.getenv("MAARIFX_BASE_URL", "https://api2.ogretimsayfam.com"))  # anahtar: MAARIFX_API_KEY
DB = Path(__file__).with_name("distributor.db")


def db() -> sqlite3.Connection:
    if "db" not in g:
        g.db = sqlite3.connect(DB)
        g.db.row_factory = sqlite3.Row
        g.db.execute("CREATE TABLE IF NOT EXISTS users (username TEXT PRIMARY KEY, password_hash TEXT NOT NULL, maarifx_token TEXT NOT NULL)")
    return g.db


@app.teardown_appcontext
def db_kapat(_exc):
    baglanti = g.pop("db", None)
    if baglanti is not None:
        baglanti.close()


@app.errorhandler(MaarifXError)
def maarifx_hatasi(e: MaarifXError):
    return jsonify(error=e.message), e.status_code or 502


def giris():
    a = request.authorization
    u = db().execute("SELECT * FROM users WHERE username = ?", (a.username,)).fetchone() if a and a.username else None
    return u if u and check_password_hash(u["password_hash"], a.password or "") else None


@app.post("/register")
def register():
    veri = request.get_json(silent=True) or {}
    ad, sifre = veri.get("username"), veri.get("password")
    if not ad or not sifre:
        return jsonify(error="username ve password gerekli"), 400
    if db().execute("SELECT 1 FROM users WHERE username = ?", (ad,)).fetchone():
        return jsonify(error="Bu kullanıcı adı alınmış"), 409
    alt = client.register_user(external_id=ad, display_name=veri.get("display_name") or ad, email=veri.get("email"))
    db().execute("INSERT INTO users VALUES (?, ?, ?)", (ad, generate_password_hash(sifre), alt.token))  # token bir daha gösterilmez
    db().commit()
    return jsonify(username=ad, daily_limit=alt.daily_limit), 201


@app.post("/solve")
def solve():
    """Çizimli: hemen inline_url döner (sayfada maarifx-yerinde.js ile açın). Metin: SSE olarak akar."""
    u = giris()
    if u is None:
        return jsonify(error="Kullanıcı adı ya da şifre hatalı"), 401
    if "image" not in request.files:
        return jsonify(error="image gerekli"), 400
    gorsel = request.files["image"].read()
    ortak = {"text": request.form.get("text", ""), "class_level": request.form.get("classLevel") or None, "sub_user_token": u["maarifx_token"]}
    if request.form.get("draw_on_image", "true") != "false":
        return jsonify(client.start(gorsel, **ortak).model_dump(exclude_none=True, exclude={"usage"})), 202

    def akis():
        try:
            for e in client.solve_stream(gorsel, draw_on_image=False, **ortak):
                yield f"event: {e.type}\ndata: {e.model_dump_json(exclude_none=True, exclude={'type'})}\n\n"
        except MaarifXError as e:
            yield f"event: error\ndata: {json.dumps({'message': e.message}, ensure_ascii=False)}\n\n"

    return Response(akis(), mimetype="text/event-stream")


@app.get("/solve/<request_id>")
def durum(request_id):
    if giris() is None:
        return jsonify(error="Kullanıcı adı ya da şifre hatalı"), 401
    return jsonify(client.get_solve(request_id).model_dump(exclude_none=True))


if __name__ == "__main__":
    app.run(port=int(os.getenv("PORT", "5000")), threaded=True)
