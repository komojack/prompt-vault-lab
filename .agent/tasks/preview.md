# preview

这是 Amplify Gen 3 的教学实验。遵循项目 AGENTS.md 与官方 aws-amplify Skill，使用 Bash。
项目根目录为当前工作目录；目标应用以 amplify.jsonc 的 name 为准；AWS 区域取环境变量 AWS_REGION。
凭证来自 EC2 实例角色；不运行浏览器登录，不创建静态 AWS 密钥，不启动其他 Agent 会话。
先核对真实 AWS 身份和目标应用。命令超时先查询 deployment get/list，不能当作部署失败直接重试。
任何 Production 发布、应用/资源/用户/数据删除、权限放宽或收费套餐修改，必须展示目标并等待用户明确确认。
保留已应用迁移，数据读写保持用户身份与 RLS。只有真实验证通过才记录成功，报告不得包含凭证。

目标环境 preview。先运行 npm run check，通过后使用 aws amplifygen3 deploy --env preview 部署已有 amplify.jsonc。若应用不存在，按 Skill 创建并核对名称。获取真实 URL、部署 ID 和后端分支，运行 verify:health（v1-baseline）和 verify:backend --env preview。不要发布 production。
