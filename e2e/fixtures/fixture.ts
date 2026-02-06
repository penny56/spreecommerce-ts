import { test as base, type Page } from '@playwright/test';
import { expect as _expect } from '@playwright/test';
import fs from 'fs';

type TestUser = {
    email: string;
    password: string;
};

type Fixtures = {
    userPage: Page;
};

export const test = base.extend<Fixtures>({
    userPage: async ({ browser }, use, workerInfo) => {

        // 1. users.json 按数组下标取 user
        const users = JSON.parse(fs.readFileSync('./e2e/data/users.json', 'utf-8')) as TestUser[];

        const user = users[workerInfo.workerIndex];
        if (!user) throw new Error(`No user found for workerIndex ${workerInfo.workerIndex}`);

        // 2. 如果本 worker 对应的 worker-x.json 这个 storageState 文件不存在，就login并生成文件
        if (!fs.existsSync(`./e2e/.auth/worker-${workerInfo.workerIndex}.json`)) {
            const context = await browser.newContext();
            const page = await context.newPage();

            await page.goto('/user/sign_in');
            await page.locator('#user_email').fill(user.email);
            await page.locator('#user_password').fill(user.password);
            await page.locator('#login-button').click();

            await context.storageState({ path: `./e2e/.auth/worker-${workerInfo.workerIndex}.json`});
            await context.close();   // 生成 worker-x.json 之后，此 context 完成使命
        }

        // 3. 使用 刚生成的|已有的 storageStage 来创建 context/page，这里的 context 是真正的测试环境，被注入 storageState
        const context = await browser.newContext({ storageState: `./e2e/.auth/worker-${workerInfo.workerIndex}.json` });
        const page = await context.newPage();

        console.log(`--- [userPage] user: ${user.email} login`)
        console.log(`--- [userPage] setup down > case start`)

        // ---------- yield ----------
        await use(page);

        // ---------- clean user state ----------
        console.log(`--- [userPage] case down > teardown start`)

        // ---------- 1. clear cart ----------

        // 取右上角的 cart 中的数量
        const cartCntStr = await page.locator('#cart-pane-link').locator('span').first().textContent();
        const cartCnt = Number(cartCntStr?.trim() ?? '0');

        if (cartCnt !== 0) {
            await page.locator('#cart-pane-link').click();
        }
        
        // 清空cart
        const removeButtons = page.locator('.remove-line-item-button')
        while (await removeButtons.count() > 0) {
            await removeButtons.first().click();
        }

        // 确认 cart 空了
        const emptyCartMsg = page.locator('p', { hasText: 'Your cart is empty.' });
        await emptyCartMsg.waitFor({ state: 'visible' });

        // ---------- 2. clear wishlist ----------

        // ---------- 3. back to clean start ----------
        await context.close();
        console.log(`--- [userPage] user: ${user.email} log out`)
    }
});

export { _expect as expect };