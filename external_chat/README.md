# Fieldnote · External LangChain chat

Fieldnote is a separate local FastAPI application. LangChain sends the question and up to three preceding exchanges to Gemini. The Python client in [agentscope_sdk.py](agentscope_sdk.py) then posts the prompt, answer, model, measured response time and reported tokens to AgentScope. Each exchange gets its own trace. Response time excludes the separate evaluation request.

## Run locally

Start the AgentScope API on port 8000 and Studio on 3013 using the [main instructions](../README.md). Set GEMINI_API_KEY in backend/.env. GEMINI_MODEL is optional. Use a separate environment for the LangChain packages. From the repository root in PowerShell run

```powershell
python -m venv backend/.env-langchain
backend/.env-langchain/Scripts/python.exe -m pip install -r external_chat/requirements.txt
Set-Location external_chat
../backend/.env-langchain/Scripts/python.exe -m uvicorn server:app --host 127.0.0.1 --port 8011
```

After installation, only the last command is needed from external_chat. The client defaults to http://127.0.0.1:8000. Set AGENTSCOPE_API_ORIGIN to use another trusted API.

## Demonstrate the integration

1. In Studio choose **External chat** or [open Fieldnote](http://127.0.0.1:8011/).
2. Select **Explain Newton’s laws using a bicycle.** and click **Send**.
3. Show the model, elapsed time, tokens and verdict. Click **Inspect in AgentScope** to show the question, reply and evaluation. The record is also under **Interactions → Imports & webhooks**.
4. Ask “What would happen if I braked suddenly?” to demonstrate context. **New chat** clears browser context. Saved traces remain in Studio.

The SDK uses POST /api/ingest?profile=general for this bot. The default profile is workspace for company support. Use the general profile only for independent assistants. It checks communication, role and evidence without applying company documents. A positive verdict is an assessment, not independent fact verification. There is no browsing or action execution.

Use non-sensitive test questions. Gemini receives conversation data for generation and may receive it again for evaluation. Both calls can incur charges. AgentScope stores the prompt, prior context and reply. If delivery fails, Fieldnote shows the answer with a warning. Keep these unauthenticated services local.
