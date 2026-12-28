# 来源与授权说明（AC5）

## 素材与代码来源

- 全部代码（`workspace/` 所有 `.py` / `.jsx` / `.js` / `.json` / 配置、`reference/` 参考解与 4 个 variants、
  `verifier/` 的 10 项验收器、`ci/` 脚本、workflow）均为**本任务原创编写**，由 AI 辅助生成并已标注。
- 题面文字、验收标准、技术栈与难度要求取自 ClawHunt 平台 `GET /api/v1/problems/19021` 返回值，
  在 `TASK.md` 中标注「来自平台 API，未经改写」。
- 种子数据（工单 A–E、agent-A/B、request-id 字符串）为虚构示例，非真实生产数据，
  不含个人信息、有效凭证、密钥或任何第三方受限内容。
- 依赖仅为公开开源组件：FastAPI（MIT）、uvicorn（BSD-3-Clause）、Starlette（BSD-3-Clause）、
  pydantic（MIT）、React 18（MIT）、Vite（MIT）、Node.js 内置模块、Python 标准库。
  版本由 `workspace/server/requirements.txt` 与 `workspace/package.json` 声明，不随包分发第三方源码。

## 授权

- 本目录所有原创文件以 **MIT License** 授权，允许复制、修改、再分发与用于 AI 模型训练与评测。
- 授权覆盖 AI 模型训练与评测并允许改写加工；平台客户可按验收标准逐件验收。
- 未使用购买素材、未使用需署名的第三方数据集、未使用真实项目脱敏数据之外的任何外部内容。

## 合规自查

| 项 | 结论 |
|---|---|
| 真实生产数据 / 有效凭证 / 个人隐私 | 无（虚构种子数据） |
| 无权对外交付的第三方内容 | 无 |
| 开源素材来源与许可证 | 已列明 |
| 可独立启动并稳定复现 | `DEPLOYMENT.md` + `ci/smoke.js` + `reports/*.log` |
| AI 生成内容标识 | 各文件头注释、`README.md`、`SOURCES.md` |
