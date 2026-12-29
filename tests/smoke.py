"""Offline two-session browser test. Needs Python Playwright, Chromium, Go and FFmpeg."""

import json
import os
import subprocess
import tempfile
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


@contextmanager
def running(page, binary, directory):
    process = subprocess.Popen(
        [binary, "-data", directory], stdout=subprocess.PIPE, text=True
    )
    try:
        url = process.stdout.readline().split()[1]
        page.goto(url)
        expect(page.locator("#practice")).to_be_visible()
        yield
    finally:
        process.terminate()
        process.wait(timeout=10)


def wait_until(page, expression):
    # Avoid injecting eval into a page that forbids it via CSP.
    for _ in range(100):
        if page.evaluate(expression):
            return
        page.wait_for_timeout(50)
    raise AssertionError(expression)


def first_session(page, video):
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.set_viewport_size({"width": 1360, "height": 900})
    page.select_option("#games", "2")
    page.select_option("#game", "2")
    page.set_input_files("#file", {"name": "bad.mp4", "mimeType": "video/mp4", "buffer": b"bad"})
    expect(page.locator("#mediaInfo")).to_contain_text("Cannot play")
    page.set_input_files("#file", video)
    expect(page.locator("#mark")).to_be_enabled()
    page.eval_on_selector("#video", "v => v.currentTime = 3")
    page.click("#mark")
    expect(page.locator("#mediaInfo")).to_contain_text("0:00 – 0:33")
    page.click("#mark")
    page.eval_on_selector("#video", "v => v.currentTime = 71")
    page.click("#mark")
    expect(page.locator("#mediaInfo")).to_contain_text("0:11 – 1:41")
    page.click("#lead")
    wait_until(page, "document.querySelector('video').currentTime > 11.1 && document.querySelector('video').currentTime < 13")
    # Skip over most of the preview and check where playback stops.
    page.eval_on_selector("#video", "v => v.currentTime = 70.9")
    wait_until(page, "document.querySelector('video').paused && document.querySelector('video').currentTime === 71")
    page.fill("#choice", "Wait")
    page.click("#next")
    wait_until(page, "document.querySelector('video').currentTime > 71")
    page.fill("#observation", "No escape")
    page.fill("#cue", "Check river first")
    page.click("#save")
    expect(page.locator("#done")).to_be_visible()


def second_session(page, video):
    expect(page.locator("#recap")).to_be_visible()
    assert "Check river first" not in page.inner_text("body")
    page.fill("#recall", "Check river")
    page.click("#reveal")
    expect(page.locator("#lastCue")).to_have_text("Check river first")
    page.select_option("#rating", "remembered")
    page.click("#continue")
    page.select_option("#outcome", "none")
    page.fill("#choice", "Roam")
    page.click("#next")
    page.fill("#observation", "Good wave")
    page.fill("#cue", "Move after crash")
    page.click("#save")
    expect(page.locator("#done")).to_be_visible()
    page.click("#journalTab")
    expect(page.locator("#summary")).to_contain_text("No comparable attempts yet")
    page.locator("summary").last.click()
    page.locator("details input").set_input_files(video)
    expect(page.locator("details video")).to_be_visible()
    with page.expect_download() as download:
        page.click("#download")
    rows = json.loads(download.value.path().read_text(encoding="utf-8"))
    assert len(rows) == 2 and rows[1]["Evidence"]["PointMS"] == 71000
    assert rows[1]["Game"] == 2 and rows[0]["Evidence"] is None
    assert rows[0]["Previous"] == rows[1]["ID"]
    page.once("dialog", lambda d: d.accept())
    with page.expect_navigation():
        page.click("#erase")
    expect(page.locator("#review")).to_be_visible()
    page.click("#journalTab")
    expect(page.locator("#actions")).to_be_hidden()
    page.close()


def run(directory):
    binary = directory / "ranklab.exe"
    video = directory / "test.webm"
    subprocess.run(["go", "build", "-o", binary, "."], check=True)
    subprocess.run([
        "ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i",
        "testsrc2=size=320x180:rate=8", "-t", "104", "-c:v", "libvpx",
        "-threads", "2", video,
    ], check=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        page = browser.new_page()
        errors, bodies = [], []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("request", lambda req: bodies.append(req.post_data_buffer) if req.method == "POST" else None)
        with running(page, binary, directory):
            first_session(page, video)
        with running(page, binary, directory):
            second_session(page, video)
        browser.close()
        assert not errors, errors
        assert len(bodies) == 2 and max(map(len, bodies)) < 2000


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        run(Path(tmp))
    print("Two-session browser test passed.")
