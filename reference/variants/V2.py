"""
p19021 V2: SECOND CORRECT IMPLEMENTATION (different architecture from reference).
Event-sourced append-only log + exclusive file lock; state is rebuilt from events.
Satisfies the same public HTTP contract, proving AC4 "different correct implementations pass".
"""
import asyncio
import json
import os
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

DB = os.environ.get("P19021_DB", "/tmp/p19021_board.json")
EVENTS = DB + ".events"
LOCK = DB + ".v2lock"

app = FastAPI(title="shared-ticket-board (V2 event-sourced)")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Request-Id"],
)


def _ensure_db():
    if not os.path.exists(DB):
        from seed import SEED
        with open(DB, "w", encoding="utf-8") as f:
            json.dump(SEED, f)


def with_lock(fn):
    for _ in range(2000):
        try:
            os.mkdir(LOCK)
            break
        except FileExistsError:
            time.sleep(0.002)
    else:
        raise RuntimeError("lock timeout")
    try:
        return fn()
    finally:
        try:
            os.rmdir(LOCK)
        except OSError:
            pass


def log():
    if not os.path.exists(EVENTS):
        with open(DB, "r", encoding="utf-8") as f:
            seed = json.load(f)
        with open(EVENTS, "w", encoding="utf-8") as f:
            f.write(json.dumps({"type": "init", "tasks": seed["tasks"]}) + "\n")
    with open(EVENTS, "r", encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def append(event):
    with open(EVENTS, "a", encoding="utf-8") as f:
        f.write(json.dumps(event) + "\n")


def rebuild():
    state = {"tasks": [], "claims": []}
    for e in log():
        if e["type"] == "init":
            state["tasks"] = [dict(t) for t in e["tasks"]]
        elif e["type"] == "claim":
            t = next(x for x in state["tasks"] if x["id"] == e["task_id"])
            t["status"] = "assigned"
            t["assigned_to"] = e["agent_id"]
            state["claims"].append({"task_id": e["task_id"], "agent_id": e["agent_id"],
                                    "request_id": e["request_id"]})
        elif e["type"] == "complete":
            t = next(x for x in state["tasks"] if x["id"] == e["task_id"])
            t["status"] = "completed"
    return state


def result(ok, task_id, agent_id, request_id, status, error=None, extra=None):
    r = {"ok": ok, "task_id": int(task_id), "agent_id": agent_id,
         "request_id": request_id, "status": status}
    if error:
        r["error"] = error
    if extra:
        r.update(extra)
    return r


_ensure_db()
with_lock(log)


@app.get("/healthz")
def healthz():
    try:
        # Validate the shared state file too, even when the event log exists.
        with open(DB, "r", encoding="utf-8") as f:
            json.load(f)
        s = rebuild()
        if not isinstance(s.get("tasks"), list):
            raise ValueError("bad state")
    except Exception as e:
        return JSONResponse(status_code=503, content={"status": "unhealthy", "reason": str(e)})
    return {"status": "ok"}


@app.get("/api/tasks")
def list_tasks():
    s = rebuild()
    return {"tasks": s["tasks"], "claims": s["claims"]}


@app.post("/api/tasks/{task_id}/claim")
async def claim(task_id: int, request: Request):
    payload = await request.json()
    agent_id = payload.get("agent_id", "anonymous")
    rid = request.headers.get("x-request-id") or ("auto-%d-%s" % (time.time_ns(), agent_id))

    def op():
        state = rebuild()
        task = next((t for t in state["tasks"] if t["id"] == int(task_id)), None)
        if not task:
            return result(False, task_id, agent_id, rid, "rejected", "unknown_task")
        previous = next((c for c in state["claims"] if c["request_id"] == rid), None)
        if previous:
            return result(True, previous["task_id"], previous["agent_id"],
                          previous["request_id"], "assigned", None, {"replayed": True})
        if task["status"] != "pending":
            return result(False, task_id, agent_id, rid, "rejected", "task_not_available")
        append({"type": "claim", "task_id": int(task_id), "agent_id": agent_id, "request_id": rid})
        return result(True, task_id, agent_id, rid, "assigned")

    return await asyncio.to_thread(with_lock, op)


@app.post("/api/tasks/{task_id}/complete")
async def complete(task_id: int, request: Request):
    payload = await request.json()
    agent_id = payload.get("agent_id", "anonymous")

    def op():
        state = rebuild()
        task = next((t for t in state["tasks"] if t["id"] == int(task_id)), None)
        if not task:
            return result(False, task_id, agent_id, None, "rejected", "unknown_task")
        if task["status"] != "assigned" or task["assigned_to"] != agent_id:
            return result(False, task_id, agent_id, None, "rejected", "invalid_transition")
        append({"type": "complete", "task_id": int(task_id), "agent_id": agent_id})
        return result(True, task_id, agent_id, None, "completed")

    return await asyncio.to_thread(with_lock, op)


_static = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "client", "dist")
if os.path.isdir(_static):
    app.mount("/", StaticFiles(directory=_static, html=True), name="spa")
