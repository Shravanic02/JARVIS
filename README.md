# JARVISX — Advanced Personal AI Assistant

JARVISX is a full-stack personal AI assistant featuring a futuristic command dashboard, voice wake-word & text-to-speech, live web search with cited sources, PDF/TXT document intelligence (RAG), permission-gated webcam computer vision & OCR, cloud-synced long-term memory, task management, and an allowlist-secured Windows desktop companion agent.

## Architecture Overview

- **Frontend (`src/`)**: React 19, Vite, Tailwind CSS v4, Motion, and Firebase client SDK (`Auth` + `Cloud Firestore`).
- **Backend Proxy (`server.ts`)**: Express server running on port `3000`, hosting all `@google/genai` API routes (`gemini-4-hydrogen`, `gemini-embedding-2`, `gemini-3.8-flash-lite-tts`, and Google Search grounding) so API keys never reach the browser.
- **Windows Companion Agent (`agent/jarvisx_agent.py`)**: Optional local FastAPI script running on `127.0.0.1:8765` with Bearer pairing token authentication and a strict allowlist of desktop actions.

## Quick Start (Local Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Set `GEMINI_API_KEY` in your environment (or AI Studio Secrets panel).
3. Start the full-stack server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Windows Companion Agent Setup

1. Install **Python 3.11+** on Windows (check *"Add python.exe to PATH"*).
2. Download `jarvisx_agent.py` from the **Computer Automation** tab inside JARVISX (or copy `agent/jarvisx_agent.py`).
3. Run in Windows PowerShell:
   ```powershell
   mkdir C:\jarvisx-agent
   cd C:\jarvisx-agent
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   pip install fastapi uvicorn pyautogui mss pillow pycaw comtypes pydantic
   uvicorn jarvisx_agent:app --host 127.0.0.1 --port 8765
   ```
4. Copy the pairing token printed in PowerShell into **JARVISX → Settings → Windows Companion Agent Pairing**.

## Security Model

- `GEMINI_API_KEY` is read strictly server-side in `server.ts`.
- All Firestore collections are scoped per verified user (`users/{uid}/...`) and enforced by `firestore.rules`.
- Arbitrary LLM-generated terminal commands are rejected; sensitive actions (`delete_file`, `send_message`, `system_power`) always pause for explicit confirmation in the UI.
- Webcam and microphone streams are strictly user-initiated and stop automatically when disabled.
