# Playwright UI Test Framework (refined by Antigravity)

并发安全 · Session 隔离 · 可维护架构

Target: https://demo.spreecommerce.org/  
Scope: User-facing UI Tests Only

---

## 一、总体设计思想（一句话版）

- worker fixture 只做「分配用户 + 登录态隔离」
- test case 永远不关心「账号从哪来」，直接消费已经登录好的 userPage
- spec 文件按功能划分，而不是按是否登录
- globalSetup 只负责创建测试用户，不做登录或导出 Session
- 登录发生在 fixture 中，按 worker-index 隔离 storageState，并生成不同的 worker-*.json
- worker 只有在执行需要 session 的 case 时才会使用 state.json
- 是否需要登录、state.json 是否存在的判断逻辑，**全部封装在 fixture 内，而不是 test 中**
- 在 test case 的实现里，通过输入参数就可以判断这个case是否需要login状态
  async ({ page }) => ➜ 一眼看出是游客态。
  async ({ userPage }) => ➜ 一眼看出是登录态。
---

## 二、整体架构（目录脑图）

```text
e2e/
├─ .auth/
│  ├─ worker-0.json      # 运行时生成：Worker 0 的会话状态
│  └─ worker-1.json      # 运行时生成：Worker 1 的会话状态
├─ data/
│  └─ users.json         # 运行时生成：注册账号元数据
├─ fixtures/
│  └─ fixture.ts         # 核心夹具：控制会话分配与后置购物车清理
├─ specs/
│  ├─ smoke.spec.ts      # 冒烟测试
│  ├─ 01-navigation.spec.ts # 免登录测试 (storageState: undefined)
│  └─ 04-cart.spec.ts    # 登录测试 (引入 userPage fixture)
└─ global-setup.ts       # 全局前置：批量注册用户
package.json
tsconfig.json
playwright.config.ts     # Playwright 全局配置
```

specs 中通过以下方式区分是否需要登录：

```ts
// 1. 无登录态用例：直接使用 Playwright 默认的游客 page 对象
test('1.1 open main page and verify key components', async ({ page }) => {
    await page.goto('/'); // 游客状态下访问首页
});
// 2. 有登录态用例：直接引入自定义 userPage 夹具（自动实现登录态注入与后置清理）
test('add to cart', async ({ userPage }) => {
    await userPage.goto('/products'); // 此时已是登录状态
});
```

---

## 三、globalSetup：只做一件事 —— 准备用户

### 目标

- 创建 N 个用户（N = workers）
- 只注册，不登录，也不保存 storageState
- 测试前，清理遗留的 ./.auth/ 目录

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
- 读取 config.workers 获得用户个数
- 循环创建账号，调用 page.goto('/user/sign_up') 注册，生成 user_0 / user_1 / user_2
- 保存到 ./data/users.json
```

globalSetup = 数据准备，不是测试

### 三方关系

| 阶段 | 做什么 | 不做什么 |
|----|----|----|
| globalSetup | 创建（注册）用户 | 登录 |
| fixture | 登录 + storageState | 创建用户 |
| test | 使用 session | 关心账号 |

---

## 四、worker fixture：并发安全的核心

### 核心原则

一个 worker = 一个专属账号 = 一个隔离的 storageState 文件（worker-X.json状态文件）

### fixture 职责

- 根据 workerIndex 取对应用户
- 登录一次
- 生成 `.auth/worker-X.json`
- test 只负责使用 page
- 后置清理，如清空 cart，context.close()关闭上下文释放内存，但不Logout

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

## 六、 UI Test Cases（实际实现的测试用例）
### 6.1 基础导航与分类列表 ([01-navigation.spec.ts](./e2e/specs/01-navigation.spec.ts))
* **TC-1.1 打开主页并校验关键组件**
  * **逻辑**：打开首页，验证网站 Logo、全局搜索框、以及 "Shop All" 链接的可见性。
* **TC-1.2 校验分类导航与无限滚动加载（Tricky 点）**
  * **Shop All 分类**：点击链接跳转，通过 `do-while` 循环不断执行 `scrollIntoViewIfNeeded()` 到最后一个商品卡片，结合 `waitForTimeout(800)` 节流，直至商品数量不再增长，统计并验证无限滚动懒加载的商品总数。
  * **Fashion / Wellness 悬停子菜单**：点击进入页面后，使用 `hover()` 悬停触发 Sub-menu 展现，断言子菜单链接（如 "Tops" / "Sportswear"）可见。
* **TC-1.3 浏览器前进与后退**
  * **逻辑**：点击第一个商品进入详情页 -> 浏览器返回 `goBack()` 验证页面退回 -> 浏览器前进 `goForward()` 验证详情页恢复。
* **TC-1.4 页面刷新状态保持**
  * **逻辑**：进入促销分类页 -> `reload()` 刷新页面 -> 校验第一个商品的 "Sale" 标签依然可见，确保刷新后状态不丢失。
### 6.2 购物车功能测试 ([04-cart.spec.ts](./e2e/specs/04-cart.spec.ts))
* **TC-4.1 添加商品到购物车（Tricky 点）**
  * **逻辑**：从列表进入商品详情页，记录初始购物车数量 `initCartCnt`。
  * **选择尺寸（动态表单定位）**：处理动态 Size 选项组（`role="group"`），通过 Locator 动态筛选定位未被禁用的第一个 input（`:not(:disabled)`），取其 ID 点击对应的 `label[for="..."]`。
  * **加购与断言**：点击 Add To Cart，利用 Web-First 自动等待断言，校验购物车角标数量为 `initCartCnt + 1`，避免在网络卡顿时直接获取数量导致失败。
* **TC-4.2 购物车信息深度校验与计算（Tricky 点）**
  * **信息提取**：动态提取商品详情页的名称与价格（考虑 Sale 折扣价逻辑，非折后则提取原价），将货币符号正则过滤转化为 Float 数值。
  * **数量操作**：点击 Increase quantity 使加购数量为 2。
  * **加购后验证**：点击 Add to Cart 后，自动触发并校验右侧侧边滑出购物车（Slideover Cart）可见。
  * **金额公式校验**：校验行项目的名称、单价匹配，且最终提取的总价是否严格等于 `unitPrice * quantity`。
---

## 核心结论

测试只关心业务行为  
账号的生命周期、登录态缓存、多线程并发隔离、测试后的脏数据清理 —— **全部由 Fixture 默默搞定**。
