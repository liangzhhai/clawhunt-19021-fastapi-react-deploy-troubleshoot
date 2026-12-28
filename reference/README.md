# reference

- `app.py` / `Board.jsx`：完整参考解；`apply.py` 一键覆盖到 `workspace/`。
- `variants/`：
  - `M1.py`：删除幂等分支（不完整实现）
  - `M2.py`：删除状态机与归属校验（不完整实现）
  - `M3.py`：针对验收硬编码绕过（规避测试）
  - `V2.py`：第二套正确实现（事件溯源 append-only 日志 + 独占文件锁），架构与参考解不同
- `ci/verify_all.sh` 把每个 variant 依次写入 `workspace/server/app.py` 并跑同一 verifier，
  原始输出见 `reports/mutant_check.log`。所有 variant 均保持 `app:app` 导出与公开契约。
