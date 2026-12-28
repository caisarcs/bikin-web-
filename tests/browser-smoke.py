#!/usr/bin/env python3
"""Real-browser Raft startup smoke test (Chromium + WebGL 2 + multiplayer)."""
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from browser_smoke_support import is_browser_unavailable, is_policy_blocked_navigation

ROOT = Path(__file__).resolve().parents[1]


def start_virtual_display():
    """Start Xvfb only when the runner has no display and Xvfb is available."""
    current_display = os.environ.get("DISPLAY", "")
    if current_display:
        display_number = current_display.rsplit(":", 1)[-1].split(".", 1)[0]
        if display_number.isdigit() and Path(f"/tmp/.X11-unix/X{display_number}").exists():
            return None, current_display
    xvfb = shutil.which("Xvfb")
    if not xvfb:
        return None, None
    for number in range(90, 130):
        display = f":{number}"
        socket_path = Path(f"/tmp/.X11-unix/X{number}")
        if socket_path.exists():
            continue
        process = subprocess.Popen(
            [xvfb, display, "-screen", "0", "1280x720x24", "-nolisten", "tcp"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        for _ in range(50):
            if process.poll() is not None:
                break
            if socket_path.exists():
                return process, display
            time.sleep(0.1)
        process.terminate()
        try:
            process.wait(timeout=2)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=2)
    return None, None


def main():
    try:
        from playwright.sync_api import sync_playwright
    except Exception as exc:
        print(f"UNAVAILABLE: Python Playwright is unavailable: {exc}", file=sys.stderr)
        return 2

    chromium = os.environ.get("RAFT_CHROMIUM") or shutil.which("chromium") or shutil.which("chromium-browser") or shutil.which("google-chrome")
    if not chromium:
        print("UNAVAILABLE: Chromium executable was not found (set RAFT_CHROMIUM).", file=sys.stderr)
        return 2

    display_process, display = start_virtual_display()
    if display:
        os.environ["DISPLAY"] = display
    headless = not bool(display)

    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]

    data_dir = tempfile.mkdtemp(prefix="raft-browser-smoke-")
    env = os.environ.copy()
    env.update({"PORT": str(port), "HOST": "127.0.0.1", "RAFT_DATA_DIR": data_dir})
    server = subprocess.Popen(["node", "index.js"], cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    result_code = 1
    try:
        ready = False
        for _ in range(100):
            if server.poll() is not None:
                output = server.stdout.read() if server.stdout else ""
                raise RuntimeError(f"Raft server exited before listening.\n{output}")
            try:
                with socket.create_connection(("127.0.0.1", port), timeout=0.2):
                    ready = True
                    break
            except OSError:
                time.sleep(0.1)
        if not ready:
            raise RuntimeError("Raft server did not listen within 10 seconds.")

        page_errors = []
        console_errors = []
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                headless=headless,
                executable_path=chromium,
                args=["--no-sandbox", "--disable-dev-shm-usage", "--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=swiftshader", "--use-angle=swiftshader"],
            )
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
            try:
                page.set_content('<!doctype html><html><body><canvas id="raft-webgl-probe" width="64" height="64"></canvas></body></html>')
                webgl = page.evaluate("""() => { const canvas = document.getElementById('raft-webgl-probe'); const gl = canvas.getContext('webgl2'); return { available: !!gl, version: gl && gl.getParameter(gl.VERSION), renderer: gl && gl.getParameter(gl.RENDERER) }; }""")
                if not webgl["available"]:
                    raise RuntimeError("WebGL2 context unavailable in this Chromium environment.")
                print(f"PASS browser environment: WebGL 2 available ({webgl['version']}; {webgl['renderer']})")
                babylon_source = (ROOT / "game/raft/assets/vendor/babylon.js").read_text(encoding="utf-8")
                page.add_script_tag(content=babylon_source)
                babylon_probe = page.evaluate("""() => {
                    const canvas = document.getElementById('raft-webgl-probe');
                    const engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, false);
                    const scene = new BABYLON.Scene(engine);
                    const camera = new BABYLON.FreeCamera('probe-camera', new BABYLON.Vector3(0, 0, -5), scene);
                    camera.setTarget(BABYLON.Vector3.Zero());
                    scene.activeCamera = camera;
                    const mesh = BABYLON.MeshBuilder.CreateBox('probe-box', {}, scene);
                    scene.render();
                    const result = { version: BABYLON.Engine.Version, meshes: scene.meshes.length, vertices: mesh.getTotalVertices(), renderWidth: engine.getRenderWidth(), renderHeight: engine.getRenderHeight() };
                    engine.dispose();
                    return result;
                }""")
                if babylon_probe["version"] != "9.40.0" or babylon_probe["meshes"] != 1 or babylon_probe["vertices"] < 8:
                    raise RuntimeError(f"Babylon WebGL smoke probe returned unexpected results: {babylon_probe}")
                print(f"PASS browser Babylon WebGL probe: v{babylon_probe['version']}, mesh vertices={babylon_probe['vertices']}, render={babylon_probe['renderWidth']}x{babylon_probe['renderHeight']}")

                try:
                    response = page.goto(f"http://127.0.0.1:{port}/game/raft/", wait_until="domcontentloaded", timeout=15000)
                except Exception as exc:
                    if is_policy_blocked_navigation(exc):
                        print("UNAVAILABLE: Chromium policy URLBlocklist blocked local Raft navigation (ERR_BLOCKED_BY_ADMINISTRATOR). This is an environment restriction, not an application failure.", file=sys.stderr)
                        result_code = 2
                        return result_code
                    if is_browser_unavailable(exc):
                        print(f"UNAVAILABLE: browser prerequisite failed: {exc}", file=sys.stderr)
                        result_code = 2
                        return result_code
                    raise RuntimeError(f"Chromium could not navigate to the local game URL: {exc}") from exc

                if response is None or response.status != 200:
                    raise RuntimeError(f"Game page HTTP status was {None if response is None else response.status}.")
                page.wait_for_function("window.RAFT_RENDERER_STATUS && window.RAFT_RENDERER_STATUS.backend === 'babylon-native'", timeout=20000)
                page.wait_for_function("window.RAFT_BABYLON_NATIVE && window.RAFT_BABYLON_NATIVE.active", timeout=20000)
                page.wait_for_selector("#raftMultiplayerBoot", timeout=15000)
                page.wait_for_function("document.querySelector('#mpi') && document.querySelector('#mpi').style.display !== 'none'", timeout=15000)
                page.locator("#mpi").fill("BrowserSmoke")
                page.locator("#mpb").click()
                page.wait_for_function("window.RAFT_STARTUP_DIAGNOSTICS?.stages?.GAME_READY?.status === 'completed'", timeout=90000)
                diagnostics = page.evaluate("window.RAFT_STARTUP_DIAGNOSTICS.snapshot()")
                if page_errors:
                    raise RuntimeError("Browser page errors: " + " | ".join(page_errors))
                if any("WebGL" in item or "shader" in item.lower() for item in console_errors):
                    raise RuntimeError("Browser reported WebGL/shader console errors: " + " | ".join(console_errors))
                if diagnostics["stages"][6]["status"] != "completed" or diagnostics["stages"][10]["status"] != "completed":
                    raise RuntimeError("Game-ready diagnostics did not confirm initial island streaming and render completion.")
                print("PASS browser gameplay smoke: Chromium entered the multiplayer world and Babylon completed GAME_READY")
                print("Browser startup stages:", ", ".join(f"{stage['id']}={stage['status']}" for stage in diagnostics["stages"]))
                result_code = 0
            finally:
                browser.close()
    except Exception as exc:
        print(f"FAIL browser Raft smoke: {exc}", file=sys.stderr)
        result_code = 1
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()
            server.wait(timeout=5)
        shutil.rmtree(data_dir, ignore_errors=True)
        if display_process:
            display_process.terminate()
            try:
                display_process.wait(timeout=3)
            except subprocess.TimeoutExpired:
                display_process.kill()
                display_process.wait(timeout=3)
    return result_code


if __name__ == "__main__":
    raise SystemExit(main())
