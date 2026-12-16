# 公共 Casdoor 刷新静默登录

## ADDED Requirements

### Requirement: Refresh restores an existing public Casdoor session silently

系统 SHALL 在 `/login`、首页和普通业务页刷新时先检查现有 SkillHub 会话；匿名时 SHALL 通过隐藏 iframe 尝试一次公共 Casdoor `prompt=none` 授权。静默授权成功时，页面 SHALL 在不离开当前路由的情况下恢复登录。

#### Scenario: Login page refresh with an existing Casdoor session

- **WHEN** 用户已在 Casdoor 登录且没有 SkillHub 会话，刷新 `/login`
- **THEN** 系统完成静默授权并跳转到受信任的 `returnTo` 或首页，不要求用户再次点击 Casdoor

#### Scenario: Business page refresh with an existing Casdoor session

- **WHEN** 用户已在 Casdoor 登录且没有 SkillHub 会话，刷新首页或普通业务深链
- **THEN** 系统保留当前 URL 并恢复 SkillHub 登录，不进行顶层 Casdoor 往返

#### Scenario: Existing SkillHub session

- **WHEN** 用户已有有效 SkillHub 会话并刷新任意允许页面
- **THEN** 系统直接使用现有会话，不创建静默认证 iframe

### Requirement: Silent failure ends without navigation

静默认证失败、超时、iframe 被 IdP 或浏览器阻止，或没有可复用的 Casdoor 会话时，系统 SHALL 结束本次尝试，不自动打开顶层 Casdoor 页面，也不阻止普通登录。

#### Scenario: No Casdoor session

- **WHEN** 匿名用户没有可用 Casdoor 会话并刷新 `/login`
- **THEN** 静默尝试结束后显示正常登录页

#### Scenario: Iframe is blocked

- **WHEN** Casdoor 拒绝被 iframe 加载或浏览器阻止第三方 Cookie
- **THEN** 当前页面仍可使用，普通登录入口保持可用

### Requirement: Existing admission and account provisioning rules are preserved

静默认证 SHALL 复用现有 OAuth 准入和身份关联流程。`ALLOW` 可按现有策略自动建号，`PENDING_APPROVAL` 只创建待审用户，`DENY` 不创建用户。

#### Scenario: First Casdoor login with OPEN admission

- **WHEN** Casdoor 静默认证成功且准入结果为 `ALLOW`
- **THEN** 首次用户按现有规则创建账号并建立会话

### Requirement: Explicit logout suppresses automatic login

仅本地退出成功后，系统 SHALL 抑制后续自动静默探测，直到用户显式选择登录方式或完成登录。联合退出 SHALL 只抑制退出返回页的首次自动探测。

#### Scenario: Finish explicit logout on the login page

- **WHEN** 用户在菜单完成本地退出、完成 Casdoor 联合退出回调或通过普通浏览器退出端点退出
- **THEN** 系统 SHALL 返回当前部署前缀下的 `/login`，主动退出不附加原业务地址

#### Scenario: Refresh after explicit logout

- **WHEN** 用户仅退出 SkillHub 或未取得联合退出地址，并刷新登录页或普通页面
- **THEN** 系统不自动使用仍存在的上游 Casdoor 会话重新登录

#### Scenario: Refresh after federated logout

- **WHEN** 用户完成联合退出，在其他子系统重新登录后刷新退出返回页
- **THEN** 系统重新尝试公共 Casdoor 静默登录

### Requirement: Restore a page after session expiry

系统 SHALL 在已登录的业务页确认会话失效后保留安全站内地址并跳到登录页，允许刷新后通过新的 Casdoor 会话返回原页面。

#### Scenario: Another application signs out and signs back in

- **WHEN** 其他子系统注销，当前用户轮询或业务接口确认会话失效
- **THEN** 系统转到登录页且不立即静默重登，其他子系统重新登录后刷新可恢复原路径、查询和片段

#### Scenario: Anonymous visitor or unavailable server

- **WHEN** 首次检查为匿名，或轮询发生网络错误、服务端故障
- **THEN** 系统不按已登录会话失效处理

### Requirement: Authentication callbacks and enterprise login boundaries remain isolated

静默自动登录 SHALL NOT 在认证/退出回调、组织级企业登录及确认、CLI/device、密码重置、拒绝/待审批页和静默回调自身运行。

#### Scenario: Organization enterprise login

- **WHEN** 用户进入组织级 OIDC、LDAP 或 CAS 登录流程
- **THEN** 公共 Casdoor 静默探测不介入，企业登录继续要求现有组织上下文

### Requirement: Silent transport exposes no authentication material

父页面和 iframe 之间 SHALL 只传递随机 attempt 和认证结果布尔值，不传递授权码、token、Cookie 或完整用户资料。

#### Scenario: Inspect iframe messages

- **WHEN** 静默回调页向父页面发送结果
- **THEN** 消息只包含类型、attempt 和认证成功标志，并且父页面校验 origin、source 与 attempt
