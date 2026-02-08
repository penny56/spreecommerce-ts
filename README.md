# Playwright UI Test Framework

并发安全 · Session 隔离 · 可维护架构

Target: https://demo.spreecommerce.org/  
Scope: User-facing UI Tests Only

---

## 一、总体设计思想（一句话版）

- worker fixture 只做「分配用户 + 登录态隔离」
- test case 永远不关心「账号从哪来」
- spec 文件按功能划分，而不是按是否登录
- globalSetup 只负责创建测试用户，不做登录
- 登录发生在 fixture 中，并按 worker 隔离 storageState
- worker 只有在执行需要 session 的 case 时才会使用 state.json
- 是否需要登录、state.json 是否存在的判断逻辑  
  **全部封装在 fixture 内，而不是 test 中**

---

## 二、整体架构（目录脑图）

```text
tests/
├─ global-setup.ts
├─ data/
│  └─ users.json
├─ fixtures/
│  └─ user.fixture.ts
├─ auth/
│  └─ login.helper.ts
├─ specs/
│  ├─ navigation.spec.ts
│  ├─ product-list.spec.ts
│  └─ cart.spec.ts
├─ playwright.config.ts
└─ .auth/
   ├─ worker-0.json
   ├─ worker-1.json
   └─ worker-2.json
```

specs 中通过以下方式区分是否需要登录：

```ts
test.describe('No session', () => {});
test.describe('With session', () => {});
```

---

## 三、globalSetup：只做一件事 —— 准备用户

### 目标

- 创建 N 个用户（N = workers）
- 不做 UI 测试
- 不保存 storageState

### 职责边界

**允许：**

- 生成账号信息
- 写入 JSON 文件

**不允许：**

- 写测试
- 执行业务流程断言
- 登录

### 逻辑示意

```ts
// global-setup.ts
- 读取 config.workers
- 生成 user_0 / user_1 / user_2
- 保存到 users.json
```

globalSetup = 数据准备，不是测试

### 三方关系

| 阶段 | 做什么 | 不做什么 |
|----|----|----|
| globalSetup | 创建用户 | 登录 |
| fixture | 登录 + storageState | 创建用户 |
| test | 使用 session | 关心账号 |

---

## 四、worker fixture：并发安全的核心

### 核心原则

一个 worker = 一个用户 = 一个 storageState 文件

### fixture 职责

- 根据 workerIndex 取对应用户
- 登录一次
- 生成 `.auth/worker-X.json`
- test 只负责使用 page

### 结构示意

```ts
test.extend({
    userPage: async ({ browser }, use, workerInfo) => {
        const statePath = `.auth/worker-${workerInfo.workerIndex}.json`;

        if (!exists(statePath)) {
            // 登录并保存 storageState
        }

        const context = await browser.newContext({
            storageState: statePath,
        });

        const page = await context.newPage();
        await use(page);
    },
});
```

并发隔离发生在 **BrowserContext 层**，不是 test 层

---

## 五、Playwright 配置（关键点）

```ts
export default defineConfig({
    workers: 3,
    globalSetup: './tests/global-setup.ts',
    use: {
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
    },
});
```

注意事项：

- 不在 config 中登录
- 不共享 storageState

---

## 六、UI Test Cases（按功能分类）

### 1️⃣ 首页 & 基础导航（Navigation）

**TC-1.1 打开首页并验证关键元素**

- 打开首页
- 校验 logo / header / footer

技术点：

- page.goto
- toBeVisible
- getByRole

---

**TC-1.2 顶部导航跳转分类页**

- 点击分类
- 验证 URL 和页面标题

---

**TC-1.3 浏览器前进 / 后退**

- 页面 A → 页面 B
- back → forward

---

**TC-1.4 页面刷新后状态保持**

- 切换分类
- refresh
- 状态保持

---

**TC-1.5 页面加载性能**

- 记录页面加载时间
- networkidle

---

### 2️⃣ 商品列表（Product Listing）

- TC-2.1 商品列表展示
- TC-2.2 点击商品进入详情页
- TC-2.3 商品图片加载
- TC-2.4 商品价格格式校验
- TC-2.5 商品列表分页

---

### 3️⃣ 商品详情页（PDP）

- TC-3.1 商品基本信息
- TC-3.2 修改商品数量
- TC-3.3 切换商品图片
- TC-3.4 商品库存校验
- TC-3.5 返回列表页

---

### 4️⃣ 购物车（Cart）

- TC-4.1 添加商品到购物车
- TC-4.2 购物车页面展示
- TC-4.3 修改商品数量
- TC-4.4 删除商品
- TC-4.5 刷新后购物车保持

---

### 5️⃣ 用户注册（Register）

- TC-5.1 打开注册页面
- TC-5.2 必填字段校验
- TC-5.3 成功注册新用户
- TC-5.4 重复邮箱注册
- TC-5.5 注册后自动登录

---

### 6️⃣ 登录 & 会话（Auth）

- TC-6.1 登录成功
- TC-6.2 登录失败
- TC-6.3 退出登录
- TC-6.4 多页面共享登录态
- TC-6.5 刷新后登录态保持

---

### 7️⃣ 结账流程（Checkout）

- TC-7.1 进入 checkout
- TC-7.2 填写地址信息
- TC-7.3 校验必填字段
- TC-7.4 支付步骤展示
- TC-7.5 下单完成

---

### 8️⃣ 搜索功能（Search）

- TC-8.1 搜索存在商品
- TC-8.2 搜索不存在商品
- TC-8.3 搜索后跳转详情页
- TC-8.4 搜索大小写一致
- TC-8.5 清空搜索

---

### 9️⃣ 响应式 & 多设备

- TC-9.1 Desktop 视图
- TC-9.2 Mobile 视图
- TC-9.3 屏幕旋转
- TC-9.4 移动端购物车
- TC-9.5 断点布局校验

---

### 🔟 稳定性 & 高级能力

- TC-10.1 网络慢速模拟
- TC-10.2 API 失败处理
- TC-10.3 异常页面截图
- TC-10.4 Trace 回放
- TC-10.5 并行执行验证

---

## 核心结论

测试只关心业务行为  
账号、登录、并发与隔离 —— 全部交给 fixture
