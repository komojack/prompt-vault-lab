# rollback

这是 Amplify Gen 3 的教学实验。遵循项目 AGENTS.md 与官方 aws-amplify Skill，使用 Bash。
项目根目录为当前工作目录；目标应用以 amplify.jsonc 的 name 为准；AWS 区域取环境变量 AWS_REGION。
凭证来自 EC2 实例角色；不运行浏览器登录，不创建静态 AWS 密钥，不启动其他 Agent 会话。
先核对真实 AWS 身份和目标应用。命令超时先查询 deployment get/list，不能当作部署失败直接重试。
任何 Production 发布、应用/资源/用户/数据删除、权限放宽或收费套餐修改，必须展示目标并等待用户明确确认。
保留已应用迁移，数据读写保持用户身份与 RLS。只有真实验证通过才记录成功，报告不得包含凭证。

先读取目标环境的真实部署状态、日志、健康版本与故障部署 ID。使用 inspect:metrics 核对 Web5xxErrors，不把没有指标当作错误为零。展示目标和稳定版本，取得明确确认后按 Skill 回滚目标环境，并验证 v2-favorites 健康和数据保留。应用回滚不删除迁移；npm run lab:recover 只修正本地故障开关。
