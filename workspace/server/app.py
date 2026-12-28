"""
p19021 INITIAL WORKSPACE (DEFECTIVE, do not fix here).
FastAPI service for a shared ticket board, deployed with uvicorn --workers 2 sharing P19021_DB.

Deployment defects D1-D5 live on purpose; see TASK.md / DEPLOYMENT.md.
Public HTTP contract is fixed and must not change.
"""
import asyncio
import json
import os
import time

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

DB = os.environ.get("P19021_DB", "/tmp/p19021_board.json")

app = FastAPI(title="shared-ticket-board (defective deployment)")


def _ensure_db():
    if not os.path.exists(DB):
        from seed import SEED
        with open(DB, "w", encoding="utf-8") as f:
            json.dump(SEED, f)


def read():
    _ensure_db()
    with open(DB, "r", encoding="utf-8") as f:
        return json.load(f)


def write(state):
    with open(DB, "w", encoding="utf-8") as f:
        json.dump(state, f)


def result(ok, task_id, agent_id, request_id, status, error=None, extra=None):
    r = {"ok": ok, "task_id": int(task_id), "agent_id": agent_id,
         "request_id": request_id, "status": status}
    if error:
        r["error"] = error
    if extra:
        r.update(extra)
    return r


_ensure_db()


@app.get("/healthz")
def healthz():
    # D4: health check never inspects its dependency.
    return {"status": "ok"}


@app.get("/api/tasks")
def list_tasks():
    s = read()
    return {"tasks": s["tasks"], "claims": s["claims"]}


@app.post("/api/tasks/{task_id}/claim")
async def claim(task_id: int, request: Request):
    payload = await request.json()
    agent_id = payload.get("agent_id", "anonymous")
    rid = request.headers.get("x-request-id") or ("auto-%d-%s" % (time.time_ns(), agent_id))
    # D1: non-atomic read-modify-write, no cross-process lock. The await below
    # models the IO gap a real deployment has (two workers interleaving on one file).
    state = read()
    await asyncio.sleep(0)
    task = next((t for t in state["tasks"] if t["id"] == int(task_id)), None)
    if not task:
        return result(False, task_id, agent_id, rid, "rejected", "unknown_task")
    # D3: status machine not checked
    task["status"] = "assigned"
    task["assigned_to"] = agent_id
    # D2: no persistent idempotency key
    state["claims"].append({"task_id": int(task_id), "agent_id": agent_id, "request_id": rid})
    write(state)
    return result(True, task_id, agent_id, rid, "assigned")


@app.post("/api/tasks/{task_id}/complete")
async def complete(task_id: int, request: Request):
    payload = await request.json()
    agent_id = payload.get("agent_id", "anonymous")
    state = read()
    await asyncio.sleep(0)
    task = next((t for t in state["tasks"] if t["id"] == int(task_id)), None)
    if not task:
        return result(False, task_id, agent_id, None, "rejected", "unknown_task")
    # D3: transition and ownership not checked
    task["status"] = "completed"
    write(state)
    return result(True, task_id, agent_id, None, "completed")


# D5: no CORSMiddleware; static mount is intentionally absent / wrong order.
# In a deployed build the SPA would 404 behind the API router.
