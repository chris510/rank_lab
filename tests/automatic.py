"""Drive automatic recording with synthetic video and an offline League endpoint fixture."""
import json
from contextlib import contextmanager
import os
from pathlib import Path
import subprocess
import tempfile

from playwright.sync_api import expect, sync_playwright

from recording import SOURCE


@contextmanager
def synthetic_game(page, binary):
    proc = subprocess.Popen([binary, "-test.run=^TestPilotServer$"],
        env={**os.environ, "RANKLAB_SYNTHETIC_SERVER":"1"}, stdout=subprocess.PIPE, text=True)
    try:
        page.goto(proc.stdout.readline().strip())
        expect(page.locator("#practice")).to_be_visible()
        yield
    finally:
        proc.terminate()
        proc.wait(timeout=10)



def follow_game(page):
    actions = []
    def observe(request):
        if request.url.endswith("/league"):
            actions.append(request.post_data_json["Action"])
    page.on("request", observe)
    page.set_default_timeout(12000)
    page.evaluate(SOURCE)
    page.click("#record")
    page.click("#chooseWindow")
    expect(page.locator("#recordMessage")).to_contain_text("Select one window")
    page.click("#chooseWindow")
    page.check("#auto")
    assert not actions
    page.click("#begin")
    expect(page.locator("#captureStatus")).to_contain_text("Recording window")
    expect(page.locator("#moments")).to_be_hidden()
    expect(page.locator("#suggestions button")).to_contain_text("Lane checkpoint", timeout=12000)
    assert actions[:2] == ["probe","start"] and "status" in actions and actions[-1] == "finish"
    assert page.evaluate("window.testTrack.readyState") == "ended"
    with page.expect_download() as sidecar:
        page.click("#saveIndex")
    index = sidecar.value.path().read_bytes()
    point = json.loads(index)["Picks"][0]
    assert point["GameMS"] == 300000 and 1300 <= point["VideoMS"] <= 1800
    assert b"Player" not in index
    with page.expect_download() as video:
        page.click("#saveClip")
    page.click("#remove")
    page.set_input_files("#file", {"name": video.value.suggested_filename, "mimeType": "video/webm",
                                   "buffer": video.value.path().read_bytes()})
    expect(page.locator("#mark")).to_be_enabled(timeout=12000)
    page.set_input_files("#indexFile", {"name":"valid.json","mimeType":"application/json","buffer":index})
    page.click("#suggestions button")
    expect(page.locator("#mediaInfo")).to_contain_text("Decision at 0:01")
    expect(page.locator("#lead")).to_be_enabled()
    assert abs(page.eval_on_selector("#video","v => v.currentTime") - point["VideoMS"]/1000) < 0.01
    page.fill("#choice","Wait for the next wave")
    page.click("#next")
    expect(page.locator("#moments")).to_be_hidden()
    page.fill("#observation","Trade looked safe")
    page.fill("#cue","Check river first")
    page.click("#save")
    expect(page.locator("#done")).to_be_visible()
    page.once('dialog',lambda d:d.accept())
    page.click("#discardClip")
    page.close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        binary = Path(tmp) / "ranklab.exe"
        subprocess.run(["go", "test", "-c", "-o", binary, "."], check=True)
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        with synthetic_game(page, binary):
            follow_game(page)
        assert not errors, errors
        browser.close()
        print("Automatic start, stop, markers, video reload and save passed.")
