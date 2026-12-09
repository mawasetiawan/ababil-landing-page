"""Roundbox LAN server. Python 3.10+, standard library only.
For trusted office LAN only; do not expose this HTTP server to the internet."""
import hashlib, hmac, json, os, secrets, sqlite3, time
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, unquote
from contextlib import contextmanager

ROOT = Path(__file__).resolve().parent
STATE = Path.home() / ".roundbox-office"
STATE.mkdir(mode=0o700, parents=True, exist_ok=True)
DB = STATE / "players.sqlite3"
STRICT = os.environ.get("ROUNDBOX_STRICT_IP", "1") != "0"
SESSION = secrets.token_hex(16)
CHARACTERS = {"yellow","blue","pink","boss","gamer","buddy","cheer","welcome"}

@contextmanager
def db():
    c = sqlite3.connect(DB, timeout=10)
    c.row_factory = sqlite3.Row
    try:
        with c:
            yield c
    finally:
        c.close()

with db() as c:
    c.executescript("""
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL,
        ipkey TEXT UNIQUE, name TEXT NOT NULL, avatar TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts(id TEXT PRIMARY KEY, player TEXT NOT NULL,
        session TEXT NOT NULL, started REAL NOT NULL, used INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS scores(session TEXT NOT NULL, player TEXT NOT NULL,
        score INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(session,player));
    """)
    c.execute("INSERT OR IGNORE INTO settings VALUES('ip_secret',?)",(secrets.token_hex(32),))
    IP_SECRET = bytes.fromhex(c.execute("SELECT value FROM settings WHERE key='ip_secret'").fetchone()[0])

class ApiError(Exception):
    def __init__(self, status, message):
        self.status, self.message = status, message

def public(row):
    return {"id":row["id"],"name":row["name"],"avatar":json.loads(row["avatar"])}

class Handler(BaseHTTPRequestHandler):
    # Do not log IP addresses or credentials.
    def log_message(self,*args): pass

    def send_json(self, status, value):
        raw=json.dumps(value,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type","application/json; charset=utf-8")
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Length",str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def token(self):
        raw=self.headers.get("Authorization","")
        if not raw.startswith("Bearer ") or len(raw)!=71:
            raise ApiError(401,"Token perangkat tidak valid.")
        val=raw[7:]
        if any(ch not in "0123456789abcdef" for ch in val):
            raise ApiError(401,"Token perangkat tidak valid.")
        return hashlib.sha256(val.encode()).hexdigest()

    def body(self):
        n=int(self.headers.get("Content-Length","0"))
        if n<0 or n>4096: raise ApiError(413,"Data terlalu besar.")
        try: v=json.loads(self.rfile.read(n))
        except Exception: raise ApiError(400,"JSON tidak valid.")
        if not isinstance(v,dict): raise ApiError(400,"JSON tidak valid.")
        return v

    def api(self,path,post):
        if path=="status" and not post:
            return {"service":"roundbox-office","strictIP":STRICT,"session":SESSION}
        if path=="leaderboard" and not post:
            with db() as c:
                rows=c.execute("SELECT p.id,p.name,p.avatar,s.score,s.at FROM scores s JOIN players p ON p.id=s.player WHERE s.session=? ORDER BY s.score DESC,s.at ASC LIMIT 20",(SESSION,)).fetchall()
                return {"scores":[dict(public(r),score=r["score"],at=r["at"]) for r in rows]}
        token=self.token()
        data=self.body() if post else {}
        ipkey=hmac.new(IP_SECRET,self.client_address[0].encode(),hashlib.sha256).hexdigest()
        with db() as c:
            if post: c.execute("BEGIN IMMEDIATE")
            p=c.execute("SELECT * FROM players WHERE token=?",(token,)).fetchone()
            if p and STRICT and p["ipkey"] != ipkey:
                raise ApiError(409,"IP perangkat berubah atau akun bukan milik IP ini. Hubungi admin kantor.")
            if path=="profile" and post:
                if p: return public(p)
                name=data.get("name")
                if not isinstance(name,str) or not 2<=len(name.strip())<=24:
                    raise ApiError(400,"Nama harus 2–24 karakter.")
                if STRICT and c.execute("SELECT id FROM players WHERE ipkey=?",(ipkey,)).fetchone():
                    raise ApiError(409,"IP ini sudah terdaftar. Gunakan browser akun sebelumnya atau hubungi admin.")
                ident="RB-"+secrets.token_hex(10)
                c.execute("INSERT INTO players VALUES(?,?,?,?,?)",(ident,token,ipkey if STRICT else None,name.strip(),json.dumps({"character":"yellow","hue":0,"tag":""})))
                return public(c.execute("SELECT * FROM players WHERE id=?",(ident,)).fetchone())
            if not p: raise ApiError(404,"Profil belum terdaftar.")
            if path=="profile" and not post: return public(p)
            if path=="avatar" and post:
                char,hue,tag=data.get("character"),data.get("hue"),data.get("tag")
                if not isinstance(char,str) or char not in CHARACTERS or type(hue) not in (int,float) or not 0<=hue<=360 or not isinstance(tag,str) or len(tag)>20:
                    raise ApiError(400,"Parameter avatar tidak valid.")
                c.execute("UPDATE players SET avatar=? WHERE id=?",(json.dumps({"character":char,"hue":hue,"tag":tag}),p["id"]))
                return public(c.execute("SELECT * FROM players WHERE id=?",(p["id"],)).fetchone())
            if path=="start" and post:
                attempt=secrets.token_hex(24)
                c.execute("DELETE FROM attempts WHERE started<?",(time.time()-600,))
                c.execute("INSERT INTO attempts VALUES(?,?,?,?,0)",(attempt,p["id"],SESSION,time.time()))
                return {"session":attempt}
            if path=="score" and post:
                score,attempt=data.get("score"),data.get("session")
                if type(score) is not int or score<0 or score>3000 or score%10 or not isinstance(attempt,str):
                    raise ApiError(400,"Skor tidak valid.")
                a=c.execute("SELECT * FROM attempts WHERE id=? AND player=? AND session=?",(attempt,p["id"],SESSION)).fetchone()
                if not a or a["used"] or not 14.8<=time.time()-a["started"]<=120:
                    raise ApiError(409,"Sesi latihan tidak valid atau sudah selesai.")
                c.execute("UPDATE attempts SET used=1 WHERE id=?",(attempt,))
                c.execute("INSERT INTO scores VALUES(?,?,?,?) ON CONFLICT(session,player) DO UPDATE SET score=excluded.score,at=excluded.at WHERE excluded.score>scores.score",(SESSION,p["id"],score,int(time.time()*1000)))
                return {"ok":True}
            raise ApiError(404,"Endpoint tidak ditemukan.")

    def handle_api(self,path,post):
        try: self.send_json(200,self.api(path,post))
        except ApiError as e: self.send_json(e.status,{"error":e.message})
        except (ValueError,TypeError): self.send_json(400,{"error":"Permintaan tidak valid."})
        except Exception: self.send_json(500,{"error":"Server gagal memproses data."})

    def do_POST(self):
        path=urlsplit(self.path).path
        if not path.startswith("/api/"): return self.send_json(404,{"error":"Not found"})
        # Do not accept cross-origin browser writes.
        origin=self.headers.get("Origin")
        if origin and origin not in ("http://"+self.headers.get("Host",""),"https://"+self.headers.get("Host","")):
            return self.send_json(403,{"error":"Origin tidak diizinkan."})
        self.handle_api(path[5:],True)

    def do_GET(self):
        path=unquote(urlsplit(self.path).path)
        if path.startswith("/api/"): return self.handle_api(path[5:],False)
        relative="index.html" if path in ("/","/index.html") else path.lstrip("/")
        if relative not in ("index.html","playground.js") and not (relative.startswith("assets/") and relative.endswith(".webp")):
            return self.send_error(404)
        target=(ROOT/relative).resolve()
        if ROOT not in target.parents or not target.is_file(): return self.send_error(404)
        raw=target.read_bytes()
        content_type={"html":"text/html; charset=utf-8","js":"text/javascript; charset=utf-8","webp":"image/webp"}[target.suffix[1:]]
        self.send_response(200)
        self.send_header("Content-Type",content_type)
        self.send_header("Content-Length",str(len(raw)))
        self.send_header("X-Content-Type-Options","nosniff")
        self.end_headers()
        self.wfile.write(raw)

if __name__=="__main__":
    port=int(os.environ.get("ROUNDBOX_PORT","8080"))
    bind=os.environ.get("ROUNDBOX_BIND","0.0.0.0")
    print("Roundbox LAN: http://localhost:"+str(port))
    print("Other PCs: http://<LAN-IP-of-this-PC>:"+str(port))
    print("Strict IP registration:",STRICT,"| database:",DB)
    print("Trusted office network only. Stop with Ctrl+C.")
    ThreadingHTTPServer((bind,port),Handler).serve_forever()
