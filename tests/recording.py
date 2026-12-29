"""Exercise the Go desktop app in Chromium with generated canvas video. No real display access."""

import os
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from smoke import running


SOURCE = """
() => {
    let first = true;
    navigator.mediaDevices.getDisplayMedia = async options => {
        if (options.audio !== false) throw new Error('Audio unexpectedly requested');
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        const ctx = canvas.getContext('2d');
        const surface = first ? 'monitor' : 'window';
        first = false;
        const stream = canvas.captureStream(20);
        const track = stream.getVideoTracks()[0];
        track.getSettings = () => ({ displaySurface: surface });
        window.testTrack = track;
        const paint = setInterval(() => {
            if (!stream.active) clearInterval(paint);
            ctx.fillStyle = '#142e55';
            ctx.fillRect(0,0,640,360);
            ctx.fillStyle = 'white';
            ctx.fillText(String(performance.now()),20,30);
        }, 50);
        return stream;
    };
}
"""


def test_capture(page):
    page.set_default_timeout(10000)
    page.evaluate(SOURCE)
    page.click("#record")
    page.click("#chooseWindow")
    expect(page.locator("#recordMessage")).to_contain_text("Select one window")
    assert page.evaluate("window.testTrack.readyState") == "ended"
    page.click("#chooseWindow")
    page.click("#begin")
    expect(page.locator("#captureStatus")).to_contain_text("Audio off")
    expect(page.locator("#captureStatus")).to_contain_text("0:02")
    page.click("#record")
    expect(page.locator("#saveClip")).to_be_visible()
    assert page.evaluate("window.testTrack.readyState") == "ended"
    with page.expect_download() as download:
        page.click("#saveClip")
    assert download.value.path().stat().st_size > 500
    page.click("#useClip")
    expect(page.locator("#mark")).to_be_enabled(timeout=12000)
    assert 0 < page.eval_on_selector("#video", "v=>v.duration") < 15
    page.click("#mark")
    expect(page.locator("#mediaInfo")).to_contain_text("Decision at")
    page.once('dialog', lambda d: d.accept())
    page.click("#discardClip")
    page.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        binary = Path(tmp) / "ranklab.exe"
        subprocess.run(["go", "build", "-o", binary, "."], check=True)
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        page = browser.new_page()
        page.on("pageerror", lambda err: print(err))
        with running(page, binary, tmp):
            test_capture(page)
        browser.close()
        print("Synthetic recorder check passed")
