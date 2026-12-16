# cleanup

这是 Amplify Gen 3 的教学实验。遵循项目 AGENTS.md 与官方 aws-amplify Skill，使用 Bash。
项目根目录为当前工作目录；目标应用以 amplify.jsonc 的 name 为准；AWS 区域取环境变量 AWS_REGION。
凭证来自 EC2 实例角色；不运行浏览器登录，不创建静态 AWS 密钥，不启动其他 Agent 会话。
先核对真实 AWS 身份和目标应用。命令超时先查询 deployment get/list，不能当作部署失败直接重试。
任何 Production 发布、应用/资源/用户/数据删除、权限放宽或收费套餐修改，必须展示目标并等待用户明确确认。
保留已应用迁移，数据读写保持用户身份与 RLS。只有真实验证通过才记录成功，报告不得包含凭证。

目标：只删除本实验的 `prompt-vault-lab` Amplify 应用。删除会不可逆地移除各环境 Backend、数据库、认证用户、业务数据和备份。**没有用户对准确应用和账户的明确确认，绝不删除。**

1. 只读核对账户、应用和环境：
   ```bash
   npm run aws -- sts get-caller-identity
   npm run aws -- amplifygen3 app list
   npm run aws -- amplifygen3 app get
   npm run aws -- amplifygen3 env get --env preview --output json
   npm run aws -- amplifygen3 env get --env production --output json
   ```
   只允许目标名称为 `prompt-vault-lab` 的应用；名称、App ID 或账户不明确时停止。
2. 向用户展示账户 ID、区域、应用名称和准确 App ID、Preview/Production 环境状态，以及删除会影响的 Backend、数据库、用户、数据和备份。明确说明不删除 EC2、其他应用或其他资源。等待用户明确同意删除这个准确 App。
3. 确认后，读取并遵循官方 Amplify Skill 的应用删除流程，使用 `amplifygen3` 删除指定 App；不要猜测或自行拼接删除命令。
4. 删除后执行：
   ```bash
   npm run aws -- amplifygen3 app list
   npm run aws -- amplifygen3 app get
   ```
   确认原 App ID 已不存在；否则如实报告未能确认删除，不继续清理其他资源。

