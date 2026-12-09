"""
JARVISX Windows Companion Agent
===============================
A lightweight, allowlist-secured local FastAPI bridge that lets the JARVISX
web dashboard execute approved Windows desktop tasks safely.

Quick Start (Windows PowerShell):
    python -m venv venv
    .\\venv\\Scripts\\Activate.ps1
    pip install fastapi uvicorn pyautogui mss pillow pycaw comtypes pydantic
    uvicorn jarvisx_agent:app --host 127.0.0.1 --port 8765
"""

import datetime
import os
import secrets
import shutil
import subprocess
import webbrowser
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

PAIRING_TOKEN = os.environ.get("JARVISX_AGENT_TOKEN") or secrets.token_urlsafe(24)
WORKSPACE_DIR = Path.home() / "Documents" / "JARVISX_Workspace"
SCREENSHOT_DIR = Path.home() / "Pictures" / "JARVISX_Screenshots"

ALLOWED_APPS: Dict[str, list[str]] = {
    "chrome": ["cmd", "/c", "start", "chrome"],
    "vscode": ["cmd", "/c", "start", "code"],
    "notepad": ["notepad.exe"],
    "calculator": ["calc.exe"],
    "explorer": ["explorer.exe"],
}

ALLOWED_FOLDERS: Dict[str, Path] = {
    "desktop": Path.home() / "Desktop",
    "documents": Path.home() / "Documents",
    "downloads": Path.home() / "Downloads",
    "pictures": Path.home() / "Pictures",
}

app = FastAPI(title="JARVISX Windows Companion Agent", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


class ExecuteRequest(BaseModel):
    action: str = Field(..., max_length=64)
    params: Dict[str, Any] = Field(default_factory=dict)
    confirmed: bool = False


def verify_token(authorization: Optional[str] = Header(default=None)) -> None:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer pairing token.")
    token = authorization.split(" ", 1)[1].strip()
    if not secrets.compare_digest(token, PAIRING_TOKEN):
        raise HTTPException(status_code=403, detail="Invalid pairing token.")


def adjust_windows_volume(mode: str, level: Optional[int] = None) -> str:
    try:
        import pyautogui  # type: ignore

        if mode == "up":
            for _ in range(5):
                pyautogui.press("volumeup")
            return "System volume increased."
        if mode == "down":
            for _ in range(5):
                pyautogui.press("volumedown")
            return "System volume decreased."
        if mode in ("mute", "unmute"):
            pyautogui.press("volumemute")
            return f"System audio toggled ({mode})."
        if mode == "set" and level is not None:
            for _ in range(50):
                pyautogui.press("volumedown")
            steps = max(0, min(50, int(level // 2)))
            for _ in range(steps):
                pyautogui.press("volumeup")
            return f"System volume adjusted to ~{level}%."
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Volume control failed: {exc}")
    return "Volume unchanged."


@app.on_event("startup")
def print_banner() -> None:
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    print("\n" + "=" * 64)
    print("JARVISX Windows Companion Agent running on http://127.0.0.1:8765")
    print(f"Pairing Token: {PAIRING_TOKEN}")
    print("Paste this token into JARVISX -> Settings -> Windows Agent Pairing.")
    print("=" * 64 + "\n")


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "status": "connected",
        "workspace": str(WORKSPACE_DIR),
        "screenshots": str(SCREENSHOT_DIR),
        "timestamp": datetime.datetime.now().isoformat(),
    }


@app.post("/execute", dependencies=[Depends(verify_token)])
def execute_action(req: ExecuteRequest) -> Dict[str, Any]:
    action = req.action.strip()
    params = req.params

    if action == "open_app":
        app_key = str(params.get("app", "")).lower()
        if app_key not in ALLOWED_APPS:
            raise HTTPException(status_code=400, detail=f"App '{app_key}' is not in the allowlist.")
        subprocess.Popen(ALLOWED_APPS[app_key], shell=False)
        return {"ok": True, "message": f"Launched {app_key}."}

    if action == "open_folder":
        folder_key = str(params.get("folder", "documents")).lower()
        target = ALLOWED_FOLDERS.get(folder_key)
        if not target or not target.exists():
            raise HTTPException(status_code=400, detail=f"Folder '{folder_key}' is not available.")
        os.startfile(str(target))  # type: ignore[attr-defined]
        return {"ok": True, "message": f"Opened folder {target}."}

    if action == "web_search":
        query = str(params.get("query", "")).strip()
        if not query:
            raise HTTPException(status_code=400, detail="Search query cannot be empty.")
        url = f"https://www.google.com/search?q={query.replace(' ', '+')}"
        webbrowser.open(url)
        return {"ok": True, "message": f"Opened Google search for '{query}'."}

    if action == "take_screenshot":
        try:
            import mss  # type: ignore
            import mss.tools  # type: ignore

            filename = f"jarvisx_{datetime.datetime.now().strftime('%Y%m%d_%H%M%S')}.png"
            out_path = SCREENSHOT_DIR / filename
            with mss.mss() as sct:
                monitor = sct.monitors[1]
                shot = sct.grab(monitor)
                mss.tools.to_png(shot.rgb, shot.size, output=str(out_path))
            return {"ok": True, "message": f"Saved screenshot to {out_path}."}
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Screenshot error: {exc}")

    if action == "volume_control":
        mode = str(params.get("mode", "up")).lower()
        level = params.get("level")
        msg = adjust_windows_volume(mode, int(level) if level is not None else None)
        return {"ok": True, "message": msg}

    if action == "get_datetime":
        now = datetime.datetime.now().strftime("%A, %B %d, %Y at %I:%M %p")
        return {"ok": True, "message": f"Current local system time: {now}."}

    if action == "create_file":
        raw_name = Path(str(params.get("filename", "note.txt"))).name
        if not raw_name:
            raw_name = "note.txt"
        content = str(params.get("content", ""))
        target = WORKSPACE_DIR / raw_name
        target.write_text(content, encoding="utf-8")
        return {"ok": True, "message": f"Created file {target}."}

    if action == "organize_folder":
        folder_key = str(params.get("folder", "downloads")).lower()
        target = ALLOWED_FOLDERS.get(folder_key)
        if not target or not target.exists():
            raise HTTPException(status_code=400, detail="Unsupported folder.")
        moved = 0
        for item in target.iterdir():
            if item.is_file():
                ext = item.suffix.lower().lstrip(".") or "other"
                dest_dir = target / f"Organized_{ext.upper()}"
                dest_dir.mkdir(exist_ok=True)
                shutil.move(str(item), str(dest_dir / item.name))
                moved += 1
        return {"ok": True, "message": f"Organized {moved} files inside {target}."}

    # Sensitive / destructive actions strictly require confirmed=True
    if action == "delete_file":
        if not req.confirmed:
            raise HTTPException(status_code=403, detail="Confirmation required to delete files.")
        raw_name = Path(str(params.get("filename", ""))).name
        target = WORKSPACE_DIR / raw_name
        if not raw_name or not target.exists() or not target.is_file():
            raise HTTPException(status_code=404, detail="File not found inside JARVISX_Workspace.")
        target.unlink()
        return {"ok": True, "message": f"Deleted {target}."}

    if action == "system_power":
        if not req.confirmed:
            raise HTTPException(status_code=403, detail="Confirmation required for system power changes.")
        mode = str(params.get("mode", "")).lower()
        if mode == "shutdown":
            subprocess.Popen(["shutdown", "/s", "/t", "5"], shell=False)
            return {"ok": True, "message": "System shutdown scheduled in 5 seconds."}
        if mode == "restart":
            subprocess.Popen(["shutdown", "/r", "/t", "5"], shell=False)
            return {"ok": True, "message": "System restart scheduled in 5 seconds."}
        if mode == "sleep":
            subprocess.Popen(["rundll32.exe", "powrprof.dll,SetSuspendState", "0,1,0"], shell=False)
            return {"ok": True, "message": "System entering sleep mode."}
        raise HTTPException(status_code=400, detail="Invalid power mode.")

    raise HTTPException(status_code=400, detail=f"Action '{action}' is not permitted.")
