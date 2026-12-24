# AgentScope

Verify what an AI support agent actually did against tool outputs and database state.

## Run locally

### 1. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Next.js)
```bash
npm install
npm run dev
```

Open `http://localhost:3000` for AgentScope Studio and `http://localhost:3000/sandbox` for the live support chatbot.
