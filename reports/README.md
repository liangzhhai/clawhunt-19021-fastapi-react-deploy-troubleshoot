# reports

`bash ci/verify_all.sh` 生成，原始输出未编辑。CI（`.github/workflows/verify.yml`）同样产出并上传为 artifact。

| 文件 | 内容 |
|---|---|
| `ci_environment.log` | runner、日期、Python/Node 版本、依赖版本 |
| `repro_before.log` | 初始缺陷 workspace 的 verifier 输出（AC2 复现） |
| `apply.log` | `reference/apply.py` 覆盖记录 |
| `verify_after.log` | 参考解的 verifier 输出（应 10/10） |
| `server_smoke.log` | `ci/smoke.js` 真实 HTTP 往返（AC2） |
| `mutant_check.log` | M1/M2/M3/V2 与恢复参考解后的 verifier 输出（AC4） |

每个 verifier 输出末尾含 `SCORE n/10`、`service = ...`、`verifier_sha256 = ...`、`exit=...`。
`verifier_sha256` 一致证明所有实现用的是同一套验收。
