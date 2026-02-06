import {test, expect } from '@playwright/test'

test.beforeEach(async ({ page }, testInfo) => {
    console.log('>>> Str to -------> ', testInfo.title)

    await page.goto("/", { waitUntil: "domcontentloaded" })
    await expect(page.getByText('Welcome to this Spree Commerce demo website')).toBeVisible();
});

test.afterEach(async ({ page }, testInfo) => {
    console.log('=== End of =======> ', testInfo.title)
});

test.describe('No session', () => {

    test.use({ storageState: undefined });

    test('1.1 open main page and verify key components', async ({ page }) => {
        
        /* logo is visible */
        await expect(page.locator('div.header-nav-container').locator('#site-logo')).toBeVisible()

        /* search field is visible */
        await expect(page.locator('#open-search')).toBeVisible()

        /* 'Shop All' link is visible */
        await expect(page.locator('div.header-nav-container').getByRole('link', { name: 'Shop All' })).toBeVisible();

    });

    test('1.2 verify catagory pages', async ({ page }) => {

        await test.step('1. "shop all" catagory', async () => {
            /**
             * 1. Click "Shop All" from the header navigation.
             * 2. Verify navigation to the products listing page.
             * 3. Scroll down to load all products.
             * 4. Show product count.
             */
            await page.locator('div.header-nav-container').getByRole('link', {name: 'Shop All'}).click();
            await expect(page).toHaveURL(/products/);   // 注意：正则不需要用引号包起来

            await expect(page.getByRole('heading', {name: 'Shop All'})).toBeVisible()

            // 记录已加载的商品数量
            const products = page.locator('div.product-card');
            let previousCount = 0;
            let currentCount = 0;

            do {
                previousCount = currentCount;
                currentCount = await products.count();
                
                // 直到最后一个 product 显示出来
                await products.last().scrollIntoViewIfNeeded();

                await page.waitForTimeout(800);
            } while (currentCount > previousCount);

            // 断言最终总商品数
            console.log('Total products loaded:', currentCount);
        });

        await test.step('2. "fashion" catagory', async () => {
            /**
             * 1. Click "Fashion" from the header navigation.
             * 2. Verify navigation to the Fashion category page.
             * 3. Hover over "Fashion" menu item.
             * 4. Verify "Tops" is visible in the Fashion submenu.
             */
            await page.locator('div.header-nav-container').getByRole('link', {name: 'Fashion'}).click();
            await expect(page).toHaveURL(/fashion/);   // 注意：正则不需要用引号包起来

            await expect(page.getByRole('heading', {name: 'Fashion'})).toBeVisible()

            /* hover 时会显示 sub-manu */
            const fashionNavItem = page.locator('div.header--nav-item', { has: page.getByRole('link', { name: 'Fashion' }) });
            await fashionNavItem.hover();

            // Fashion 中的 sub-manu 中，Tops 这一项可见
            await expect(fashionNavItem.getByRole('link', {name: 'Tops'})).toBeVisible();
        });

        await test.step('3. "wellness" catagory', async () => {
            /**
             * 1. Click "wellness" from the header navigation.
             * 2. Verify navigation to the wellness category page.
             * 3. Hover over "wellness" menu item.
             * 4. Verify "Sportswear" is visible in the wellness submenu.
             */
            await page.locator('div.header-nav-container').getByRole('link', {name: 'Wellness'}).click();
            await expect(page).toHaveURL(/wellness/);   // 注意：正则不需要用引号包起来

            await expect(page.getByRole('heading', {name: 'Wellness'})).toBeVisible()

            /* hover 时会显示 sub-manu */
            const wellnessNavItem = page.locator('div.header--nav-item', { has: page.getByRole('link', { name: 'Wellness' }) });
            await wellnessNavItem.hover();

            // Wellness 中的 sub-manu 中，Sportswear 这一项可见
            await expect(wellnessNavItem.getByRole('link', {name: 'Sportswear'})).toBeVisible();
        });

        await test.step('4. "new arrivals" catagory', async () => {
            /**
             * 1. Click "new arrivals" from the header navigation.
             * 2. Verify navigation to the products listing page.
             * 3. Scroll down to load all products.
             * 4. Show product count.
             */
            await page.locator('div.header-nav-container').getByRole('link', {name: 'New Arrivals'}).click();
            await expect(page).toHaveURL(/new-arrivals/);   // 注意：正则不需要用引号包起来

            await expect(page.getByRole('heading', {name: 'New Arrivals'})).toBeVisible()

            // 记录已加载的商品数量
            const products = page.locator('div.product-card');
            let previousCount = 0;
            let currentCount = 0;

            do {
                previousCount = currentCount;
                currentCount = await products.count();
                
                // 直到最后一个 product 显示出来
                await products.last().scrollIntoViewIfNeeded();

                await page.waitForTimeout(800);
            } while (currentCount > previousCount);

            // 断言最终总商品数
            console.log('Total products loaded:', currentCount);
        });

        await test.step('5. "Sale" catagory', async () => {
            /**
             * 1. Click "Sale" from the header navigation.
             * 2. Verify navigation to the products listing page.
             * 3. Scroll down to load all products.
             * 4. Show product count.
             */
            await page.locator('div.header-nav-container').getByRole('link', {name: 'Sale'}).click();
            await expect(page).toHaveURL(/on-sale/);   // 注意：正则不需要用引号包起来

            await expect(page.getByRole('heading', {name: 'Sale'})).toBeVisible()

            // 记录已加载的商品数量
            const products = page.locator('div.product-card');
            let previousCount = 0;
            let currentCount = 0;

            do {
                previousCount = currentCount;
                currentCount = await products.count();
                
                // 直到最后一个 product 显示出来
                await products.last().scrollIntoViewIfNeeded();

                await page.waitForTimeout(800);
            } while (currentCount > previousCount);

            // 断言最终总商品数
            console.log('Total products loaded:', currentCount);
        });

    });

    test('1.3 go backward and forward', async ({ page }) => {
        /**
         * Verify browser backward and forward navigation.
         *
         * Steps:
         * 1. Navigate to a product details page.
         * 2. Verify the product page URL.
         * 3. Use browser back navigation.
         * 4. Verify returning to the previous page.
         */
        await page.locator('div.product-card').first().click() 

        await expect(page).toHaveURL(/products/)

        await page.goBack()

        expect(page.url()).not.toContain('products');

        await page.goForward()

        await expect(page).toHaveURL(/products/)
    });

    test('1.4 refresh and the state sustain as before refreshment', async ({ page }) => {
        /**
         * 1. 打开 Sale 分类页面
         * 2. 验证页面 URL 和标题正确显示
         * 3. page.reload()
         * 4. 检查第一个商品包含 “Sale” 标签并可见
         */

        await page.locator('div.header-nav-container').getByRole('link', {name: 'Sale'}).click();
        await expect(page).toHaveURL(/on-sale/);   // 注意：正则不需要用引号包起来

        await expect(page.getByRole('heading', {name: 'Sale'})).toBeVisible()

        await page.reload()

        const firstProduct = page.locator('div.product-card').first()

        await expect(firstProduct.locator('div.product-label--sale', { hasText: 'Sale' })).toBeVisible();
    });

});
