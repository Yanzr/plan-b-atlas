"""Run actual Chromium end-to-end checks against a local static HTTP server."""
import argparse, json, os, pathlib, threading, tempfile
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=ROOT,**kw)
    def log_message(self,*_):pass
def run(output):
    server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/"
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1366,"height":900},accept_downloads=True)
        errors=[];external=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("request",lambda req:external.append(req.url) if not req.url.startswith(url) else None)
        page.goto(url);page.get_by_text("All 3 essential tasks ready in this model.").wait_for()
        assert "0 / 3" in page.locator("#stats").inner_text()
        assert "3 / 3" in page.locator("#stats").inner_text()
        assert page.get_by_text("Switch to community hall",exact=True).is_visible()
        if output:page.screenshot(path=str(output/"desktop.png"),full_page=True)
        page.locator("#budget").fill("2")
        assert "3 essential task(s) remain blocked." in page.locator("#recommendation").inner_text()
        assert "Budget shortfall: 1 points." in page.locator("#recommendation").inner_text()
        page.locator("#budget").fill("4")
        page.locator("#scenario").select_option("1")
        assert "Call deputy host" in page.locator("#recommendation").inner_text()
        page.locator("#scenario").select_option("0")
        page.locator('input[value="access"]').check()
        assert "Unavailable" in page.locator('label:has(input[value="access"])').inner_text()
        page.locator('input[value="access"]').uncheck()
        with page.expect_download() as dl:page.locator("#download").click()
        brief=pathlib.Path(dl.value.path()).read_text()
        assert "Switch to community hall" in brief and "Confirm arrangements" in brief
        with page.expect_download() as dl:page.locator("#export").click()
        model=json.loads(pathlib.Path(dl.value.path()).read_text())
        assert model["scenarios"][0]["name"]=="Exported current disruption"
        page.locator("#edit").click()
        page.locator("#source").fill('{"title":"bad"}')
        page.locator("#apply").click()
        assert page.locator("#error").inner_text()
        model["title"]="Custom practice event"
        page.locator("#source").fill(json.dumps(model))
        page.locator("#apply").click()
        assert page.locator("#model-title").inner_text()=="Custom practice event"
        page.locator("#reset").click()
        assert page.locator("#model-title").inner_text()=="Saturday repair café"
        page.locator("#budget").focus();page.keyboard.press("ArrowDown")
        assert page.locator("#budget").input_value()=="3"
        page.locator("#edit").click();page.keyboard.press("Escape")
        assert not page.locator("#editor").is_visible()
        assert errors==[],errors
        assert external==[],external
        mobile=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,device_scale_factor=1)
        mobile.goto(url);mobile.get_by_text("All 3 essential tasks ready in this model.").wait_for()
        assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth")
        mobile.locator("#scenario").select_option("2")
        assert mobile.locator("#scenario").input_value()=="2"
        if output:mobile.screenshot(path=str(output/"mobile.png"),full_page=True)
        browser.close()
    server.shutdown()
    print("PASS: real Chromium desktop/mobile, scenario, budget, resource toggle, imports, downloads, reset, keyboard, no external requests and no page errors.")
if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--output",type=pathlib.Path);args=parser.parse_args()
    if args.output:args.output.mkdir(parents=True,exist_ok=True)
    run(args.output)
