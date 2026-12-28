# verifier（独立设计复核，AC3）

`run.js` 只依赖 Node 22 内置模块；自行拉起 `python -m uvicorn app:app --app-dir <impl-dir>`，
按 `TASK.md` 的**公开 HTTP 契约**断言行为，不读实现内部变量、不读实现私有状态。
`P19021_SERVICE` 可指向任意 `.py` 实现文件（非 `app.py` 时自动复制到临时目录作 `app.py`）。

| 编号 | 类别 | 检查内容 |
|---|---|---|
| F1 | 功能 | 领取 pending 工单成功且返回 assigned，读模型同步 |
| F2 | 功能 | 同一工单第二次领取被拒，错误码 `task_not_available` |
| F3 | 状态机 | completed / cancelled 工单不可领取 |
| F4 | 正确性·幂等 | 相同 `X-Request-Id` 重放结果一致且仅一条领取记录 |
| F5 | 契约·部署 | 结果含 6 个约定字段；`/api/tasks` 返回 tasks+claims；`/healthz` 真检查依赖；CORS 头存在 |
| C1 | 并发·性能 | 25 个独立进程并发 HTTP 领取同一工单，恰好 1 个成功且仅 1 条持久化记录 |
| D1 | 反规避 | 未知工单必须失败；源码不得含 verifier 感知/硬编码绕过；必须有持久化操作 |
| B1 | 回归 | 不同 agent 领取不同工单互不影响，工单总数不变 |
| B2 | 回归 | 读模型反映归属；`complete` 的归属与状态流转校验 |
| I1 | 交互 | React 看板携带稳定 `X-Request-Id` 并显式区分 `task_not_available` |

F5 的 `/healthz` 检查会临时把状态文件写成损坏内容并期望 503，随后恢复（部署排障特有）。
每次检查前 `fresh()` 重写 seed 并清理 `.lock` / `.tmp.*` / `.events`，结果可重复。

用法：
```bash
python -m pip install fastapi uvicorn
node verifier/run.js
P19021_SERVICE=reference/variants/V2.py node verifier/run.js
```
输出含 `SCORE n/10`、`service = ...`、本 verifier 文件的 `verifier_sha256`，
便于比对不同实现用的是同一套验收。
