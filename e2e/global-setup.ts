import { chromium } from "@playwright/test";
import type { FullConfig } from '@playwright/test';
import fs from 'fs';

console.log('>>> USING E2E GLOBAL SETUP <<<');

type TestUser = {
    email: string;
    password: string;
};

/**
 * 这份代码 通过 UI 注册用户
 * 不登录，不做任何断言，不保存 session
 * @param config
 */
export default async function globalSetup(config: FullConfig) {

    // ===== 清理上一次 test run 遗留的 auth state =====
    fs.rmSync('./e2e/.auth', { recursive: true, force: true });

    const workers = config.workers ?? 1;
    const users: TestUser[] = [];

    const browser = await chromium.launch();

    console.log(`>>> Global setup start: creating ${workers} test users`);

    for (let i = 0; i < workers; i++) {
        const rand = Math.floor(Math.random() * 900) + 100; // 100–999
        const email = `user_${rand}@test.com`;
        const password = `user_${rand}@test.com`;

        // 每个用户创建一个新的 context，避免已登录干扰
        const context = await browser.newContext();
        const page = await context.newPage();

        await page.goto('https://demo.spreecommerce.org/user/sign_up');
        await page.locator('#user_email').fill(email);
        await page.locator('#user_password').fill(password);
        await page.locator('#user_password_confirmation').fill(password);
        await page.locator('css=input[value="Sign Up"]').click();

        console.log(`Creating user: ${email}`);

        // 只等待，不做 assert 等业务判断
        await page.waitForLoadState('networkidle');

        users.push( {email, password} );

        await context.close();
    }

    await browser.close();
    fs.writeFileSync('./e2e/data/users.json', JSON.stringify(users, null, 4), 'utf-8')

    console.log(`>>> Global setup finished: ${users.length} users created`);
}