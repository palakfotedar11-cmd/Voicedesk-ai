# VoiceDesk AI — Full-Stack Customer Support Platform

A runnable portfolio project built with React + Vite and FastAPI + SQLite.
It includes:
- AI chat through Groq (optional; works in demo mode without a key)
- Persistent conversations and messages
- Order lookup against seeded demo records
- Support ticket creation and resolution
- Knowledge-base document upload (`.txt` and `.md`) with retrieval-augmented answers
- Browser speech recognition and text-to-speech
- Admin dashboard with support analytics

## Requirements
- Python 3.10+
- Node.js 18+
- VS Code

## 1. Open the project
Extract the ZIP, then open the `voicedesk-ai` folder in VS Code.

## 2. Start the backend
Open a terminal:

```bash
cd backend
python -m venv .venv
```

Activate it:

**Windows PowerShell**
```powershell
.venv\Scripts\Activate.ps1
```

**Windows CMD**
```cmd
.venv\Scripts\activate.bat
```

**macOS/Linux**
```bash
source .venv/bin/activate
```

Install and start:

```bash
pip install -r requirements.txt
```

Copy `.env.example` to `.env`. The project runs without an API key in demo mode.
For actual LLM responses, add a Groq API key to `.env`:

```env
GROQ_API_KEY=your_key_here
GROQ_MODEL=llama-3.3-70b-versatile
```

Get a key at https://console.groq.com/

Run:

```bash
uvicorn app.main:app --reload
```

Backend: http://127.0.0.1:8000  
API docs: http://127.0.0.1:8000/docs

## 3. Start the frontend
Open a second VS Code terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite, usually http://localhost:5173.

## Demo order IDs
- `1001` — Wireless Headphones — Shipped
- `1002` — Smart Watch — Processing
- `1003` — Bluetooth Speaker — Delivered

These are fictional demo records. Do not enter real customer information.

## Knowledge base
Use the Knowledge Base panel to upload `.txt` or `.md` FAQ/policy files.
The backend stores document text in SQLite and retrieves relevant chunks for chat.
For a real deployment, replace the simple lexical retriever with a vector database
and add file-size limits, malware scanning, access controls and stronger parsing.

## Important project notes
- Browser voice recognition support depends on the browser. Chrome/Edge generally provide the best support.
- Groq is an external API. Without `GROQ_API_KEY`, VoiceDesk uses a deterministic demo response mode.
- SQLite is intended for local development. Use PostgreSQL for a multi-user production deployment.
- This is a portfolio starter, not a production-ready system. Before public deployment add authentication,
  authorization, rate limiting, privacy controls, audit logging, tests, and secure secrets management.
