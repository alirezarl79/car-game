import re
import urllib.request

BASE = "https://raw.githubusercontent.com/alirezarl79/car-game/14e39f25ab0d93a43c4d13a942152ccc8440e046/index.html"

html = urllib.request.urlopen(BASE).read().decode("utf-8")
start = html.index("<script>")
shell = html[:start]
m = re.search(r"<script>(.*?)</script>", html[start:], re.S)
engine = m.group(1)

with open("engine.js", "w", encoding="utf-8") as f:
    f.write(engine)

game = open("game.js", encoding="utf-8").read()
out = shell + "<script>\n" + engine + "\n</script>\n<script>\n" + game + "\n</script>\n</body></html>"

with open("index.html", "w", encoding="utf-8") as f:
    f.write(out)

print("index.html", len(out), "bytes; engine", len(engine))
