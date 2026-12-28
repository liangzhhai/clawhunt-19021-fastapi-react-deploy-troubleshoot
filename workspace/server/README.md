# workspace/server（初始，有意留缺陷）

`app.py` 是 FastAPI 服务唯一实现入口，导出 `app`；`seed.py` 为虚构种子数据；
`serve.py` 为等价启动器；`requirements.txt` 只有 fastapi 与 uvicorn；
`Dockerfile` / `docker-compose.yml` 给出 `--workers 2` 的最小可复现部署编排。

公开 HTTP 契约见 `TASK.md`。**初始 workspace 有意留缺陷，不要在此目录修复；修复见 `reference/`。**
