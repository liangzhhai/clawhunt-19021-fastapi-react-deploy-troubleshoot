# ci

- `verify_all.sh`：一次跑完 初始缺陷复现 → 应用参考解 → 参考解验证 → HTTP 冒烟 →
  4 个 variants → 恢复参考解；原始输出全部落到 `reports/*.log`。
- `smoke.js`：真实启动 uvicorn 并做一次完整 HTTP 往返（AC2 端到端证据）。
- `.github/workflows/verify.yml`：`setup-python` + `pip install fastapi uvicorn` +
  `setup-node@22`，跑同一脚本并上传 `reports/*.log` 为 artifact。
