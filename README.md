# p19021 — FastAPI + React 部署排障题包（ClawHunt 19021 交付）

原创题包，一题一交。所有代码与素材为本任务原创，MIT 授权，AI 辅助生成并标注（见 `SOURCES.md`）。

## 目录

| 路径 | 内容 |
|---|---|
| `TASK.md` | 平台原题面 + 选题一句话 + 故障注入表 + 公开 HTTP 契约 |
| `DEPLOYMENT.md` | 部署排障场景、启动方式、复现步骤、验收映射 |
| `SOURCES.md` | 来源与授权说明（AC5） |
| `meta.json` | 题包元数据 |
| `workspace/` | 初始 workspace（**有意留缺陷，不要在此修复**）：`server/` FastAPI + `client/` React |
| `reference/` | 参考解 `app.py` / `Board.jsx` / `apply.py`，及 `variants/` 四个实现 |
| `verifier/` | 独立设计的 `run.js`（10 项）+ `claim_once.js`（并发探针） |
| `ci/` | `verify_all.sh`、`smoke.js` |
| `.github/workflows/verify.yml` | GitHub Actions 真实 CI |
| `reports/` | 本机与 CI 的原始未编辑日志 |

## 快速验证

```bash
python -m pip install fastapi uvicorn     # 唯一服务端依赖
bash ci/verify_all.sh
cat reports/repro_before.log              # 初始缺陷版，应显著低于 10/10
cat reports/verify_after.log              # 参考解，应 10/10
cat reports/mutant_check.log              # M1/M2/M3 REJECTED、V2 10/10、恢复 10/10
cat reports/server_smoke.log              # HTTP 往返 SMOKE PASS
```

## 验收标准映射

| AC | 证据 |
|---|---|
| 1 题齐全 | `TASK.md`、`workspace/`、`reference/`、`verifier/`、`DEPLOYMENT.md` |
| 2 独立启动复现 | `ci/smoke.js` 真实启动 uvicorn + `reports/server_smoke.log`；`verifier/run.js` 自行拉起服务 |
| 3 独立复核、功能/回归/正确性/性能/交互 | `verifier/README.md` 10 项表（F/C/D/B/I）、`verifier_sha256` 自证 |
| 4 不完整与规避不通过、不同正确实现均通过 | `reports/mutant_check.log`：M1/M2/M3 REJECTED、V2 与参考解不同架构仍 10/10 |
| 5 来源授权 | `SOURCES.md`、各目录 README 版权行 |

AI 生成内容已按《人工智能生成合成内容标识办法》在文件头/本 README 标注。
