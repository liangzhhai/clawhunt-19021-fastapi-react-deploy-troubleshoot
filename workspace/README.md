# workspace（初始，有意留缺陷）

- 服务端：`server/app.py`（FastAPI + uvicorn）、`server/seed.py`、`server/serve.py`、
  `server/requirements.txt`、`server/Dockerfile`、`server/docker-compose.yml`
- 前端：`client/Board.jsx`（React 18）、`client/main.jsx`、`client/index.html`、`vite.config.js`
- 启动：
  ```bash
  cd server && python -m pip install -r requirements.txt
  P19021_DB=/tmp/p19021_board.json python -m uvicorn app:app --app-dir . --host 127.0.0.1 --port 3200
  npm install && npm run dev            # :5173，/api 代理到 :3200
  ```
- 复现：`bash ci/verify_all.sh`（题包根目录）；初始版见 `reports/repro_before.log`，
  应用参考解 `python reference/apply.py` 后应 10/10。

本目录所有文件为原创，MIT 授权，AI 辅助生成并标注。
