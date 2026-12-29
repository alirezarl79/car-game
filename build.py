import os, re, base64, gzip, urllib.request

BASE = "https://raw.githubusercontent.com/alirezarl79/car-game/14e39f25ab0d93a43c4d13a942152ccc8440e046/index.html"


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    return urllib.request.urlopen(req).read().decode("utf-8")


def drive_text(file_id):
    return fetch("https://drive.usercontent.google.com/download?id=" + file_id + "&export=download&confirm=t")


def unpack(name, file_id):
    if os.path.exists(name):
        return open(name, encoding="utf-8").read()
    b64 = name + ".b64"
    if os.path.exists(b64):
        raw = open(b64, encoding="utf-8").read().strip()
        return gzip.decompress(base64.b64decode(raw)).decode("utf-8")
    return drive_text(file_id)


def maybe_gunzip(text):
    if text.startswith("GZB64:"):
        return gzip.decompress(base64.b64decode(text[6:].strip())).decode("utf-8")
    return text


# ---------- شل (HTML/CSS) ----------
SHELL_ID = os.environ.get("SHELL_ID", "1-zjyyVLVAU5EMTb8MZI2A7RLfUtiqeEj")
if os.path.exists("shell.html") or os.path.exists("shell.html.b64"):
    shell = unpack("shell.html", SHELL_ID)
else:
    shell = drive_text(SHELL_ID)

# ---------- موتور three.js (از کامیت پایه) ----------
if os.path.exists("engine.js") and os.path.getsize("engine.js") > 50000:
    engine = open("engine.js", encoding="utf-8").read()
elif os.environ.get("ENGINE_ID") or True:
    engine = drive_text(os.environ.get("ENGINE_ID", "1halpS4HhKW_ZK4LiHaL3t3xLOi7uAQg9"))
else:
    html = fetch(BASE)
    start = html.index("<script>")
    m = re.search(r"<script>(.*?)</script>", html[start:], re.S)
    engine = m.group(1)
    with open("engine.js", "w", encoding="utf-8") as f:
        f.write(engine)

# ---------- دادهٔ مدل پیکان و درخت‌ها ----------
DATA_ID = os.environ.get("DATA_ID", "1tSYcLMb1xaNtYYthubR7okbs2Hs7ctIU")
data = unpack("game_data.js", DATA_ID)

# ---------- مدل‌های اضافه (آدم‌ها و ...) ----------
EXTRA_ID = os.environ.get("EXTRA_ID", "1sQnz1Fg7SyiOr4opau2m70lmfTQr46Qh")
extra = ""
if EXTRA_ID:
    try:
        extra = maybe_gunzip(drive_text(EXTRA_ID)) + "\n"
    except Exception as e:
        print("extra skipped:", e)

# ---------- کد بازی ----------
GAME_ID = os.environ.get("GAME_ID", "18VjqHza3pw0O1-2eJh8zyZxBURAbKEG6")
ENGINE_ID = os.environ.get("ENGINE_ID", "1halpS4HhKW_ZK4LiHaL3t3xLOi7uAQg9")
if os.path.exists("game_v3.js") or os.path.exists("game_v3.js.b64"):
    game = unpack("game_v3.js", GAME_ID)
else:
    game = maybe_gunzip(drive_text(GAME_ID))

out = (shell + "<script>\n" + engine + "\n</script>\n<script>\n" + data +
       "\n</script>\n<script>\n" + extra + "\n</script>\n<script>\n" + game +
       "\n</script>\n</body></html>")

with open("index.html", "w", encoding="utf-8") as f:
    f.write(out)

print("index.html", len(out), "bytes; engine", len(engine), "game", len(game), "data", len(data), "extra", len(extra))
