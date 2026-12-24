npx esbuild sheet.ts --bundle --outfile=/tmp/s.js --log-level=warning && python3 - <<'P'
import base64
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    g=b.new_page(); g.on("pageerror",lambda e:print(e)); g.set_content("<body>"); g.add_script_tag(path="/tmp/s.js")
    open("/tmp/sheet.jpg","wb").write(base64.b64decode(g.evaluate("window.sheet").split(",")[1]))
P
