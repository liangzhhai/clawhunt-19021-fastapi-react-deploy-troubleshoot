# 部署排障场景与复现步骤（AC2）

## 场景

`shared-ticket-board` 是一个 FastAPI 后端 + React 前端的小型服务。运维用 `uvicorn --workers 2`
部署，两个 worker 共享同一份 JSON 状态文件（`P19021_DB`）；前端由 Vite 构建，部署态由后端
`StaticFiles` 挂载在 `/`，开发态由 Vite 代理 `/api` 到后端。上线后出现 `TASK.md` D1–D6 六类故障。

## 环境

- Python 3.12+，仅 `fastapi` 与 `uvicorn` 两个依赖（`workspace/server/requirements.txt`）
- Node 22（verifier 与前端构建，verifier 只用内置模块）
- 无需数据库、无需外部服务、无需网络（除 pip 安装依赖）

## 独立启动

```bash
cd workspace/server
python -m pip install -r requirements.txt
P19021_DB=/tmp/p19021_board.json python -m uvicorn app:app --host 127.0.0.1 --port 3200
# 另开终端
curl http://127.0.0.1:3200/api/tasks
curl -X POST http://127.0.0.1:3200/api/tasks/1/claim \
     -H 'Content-Type: application/json' -H 'X-Request-Id: r1' -d '{"agent_id":"agent-A"}'
```

前端开发态：

```bash
cd workspace
npm install && npm run dev        # :5173，/api 代理到 :3200
```

部署态：`workspace/server/Dockerfile` 与 `docker-compose.yml` 给出最小可复现编排，
`npm run build` 产物由后端 `app.mount("/", StaticFiles(...))` 提供（须放在 API 路由之后）。

## 稳定复现

`verifier/run.js` 由 Node 自行拉起 `python -m uvicorn app:app --app-dir <impl-dir>`，
把 `P19021_DB` 指向临时 seed 文件，轮询 `/api/tasks` 就绪后跑 10 项检查，结束 kill 子进程。
每次检查前 `fresh()` 重写 seed 并清理 `.lock` / `.tmp.*` / `.events`，因此结果可重复、互不污染。

`ci/smoke.js` 独立复现一次完整 HTTP 往返（AC2 的端到端证据）。

## 修复要点（参考解）

- 跨进程目录锁 `os.mkdir(lock)` + 重试，包住整个 read-modify-write；`os.replace(tmp, db)` 原子替换
- 幂等键持久化在 `claims[].request_id`，重放返回首次结果且 `replayed: true`
- 显式状态机 `pending -> assigned -> completed`，`complete` 校验 `assigned_to`
- `/healthz` 真读状态文件，损坏时 503
- `CORSMiddleware` 放行开发态 origin，`StaticFiles` 挂载在 API 路由之后
- React 每次 mutation 生成稳定 `X-Request-Id`，显式区分 `task_not_available`

## 不变式

公开 HTTP 契约、种子数据字段、错误码三者不因修复改变；`reference/variants/V2.py`
用「事件溯源 append-only 日志 + 独占文件锁」这一**不同架构**满足同一契约，验证 AC4。
