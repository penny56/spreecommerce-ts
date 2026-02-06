import {test, expect } from '../fixtures/fixture.js';

test.beforeEach(async ({}, testInfo) => {
    console.log('>>> Str to -------> ', testInfo.title)
});

test.afterEach(async ({}, testInfo) => {
    console.log('=== End of =======> ', testInfo.title)
});

test('4.1 add a product to cart', async ({ userPage }) => {

    // --------- 1 进入 shop all ----------
    await userPage.goto("/", { waitUntil: "domcontentloaded" })
    await expect(userPage.getByRole('heading', {name: 'Welcome to this Spree Commerce demo website'})).toBeVisible();

    await userPage.locator('div.header-nav-container').getByRole('link', {name: 'Shop All'}).click();
    await expect(userPage).toHaveURL(/products/);   // 注意：正则不需要用引号包起来
    await expect(userPage.getByRole('heading', {name: 'Shop All'})).toBeVisible();

    // 等待商品列表完全加载
    await userPage.waitForSelector('.product-card-title', { state: 'visible' });

    // --------- 2 进入一个 product details page ----------
    // 点击第一个商品卡片，并验证确实在商品详情页
    await userPage.locator('.product-card-title').first().click();
    await expect(userPage).toHaveURL(/\/products\/.+/);
    await expect(userPage.locator('.section-product-details')).toBeVisible();

    // --------- 3 拿到 initCartCnt ----------
    let cartBadge = userPage.locator('#cart-pane-link').locator('span.cart-counter')
    let rawText = await cartBadge.textContent();
    const initCartCnt = rawText?.trim() ? Number(rawText.trim()) : 0;

    // --------- 4 选择 size ，加 cart ----------
    // 定位 Size 下拉
    const sizeDropdown = userPage.locator('div[role="group"][aria-label="Size"]');
    // 点击打开下拉
    await sizeDropdown.locator('button').click();
    // 随意选择一个 option（第一个可用的 size）
    const firstOption = sizeDropdown.locator('input[name="Size"]:not(:disabled)').first();
    const optionId = await firstOption.getAttribute('id');
    // 点击对应 label
    await sizeDropdown.locator(`label[for="${optionId}"]`).click();

    // --------- 5 点击 add to cart ----------
    const addButton = userPage.getByRole('button', {name: 'Add To Cart'});
    await expect(addButton).toBeVisible();
    await addButton.click();

    // --------- 6 关闭弹出的右侧 cart ----------
    // await expect(userPage.locator('#slideover-cart')).toBeVisible();
    // await userPage.locator('button[aria-label="Close sidebar"]').click();

    // --------- 7 拿到 currCartCnt，对比 ----------
    cartBadge = userPage.locator('#cart-pane-link').locator('span.cart-counter');
    await expect(userPage.getByRole('link', { name: /Items in cart/ })).toContainText(String(initCartCnt + 1));
    // await expect(cartBadge).toHaveText(String(initCartCnt+1));
});

test('4.2 cart information verification', async ({ userPage }) => {

    // --------- 1 进入 shop all ----------
    await userPage.goto("/", { waitUntil: "domcontentloaded" })
    await expect(userPage.getByText('Welcome to this Spree Commerce demo website')).toBeVisible();

    await userPage.locator('div.header-nav-container').getByRole('link', {name: 'Shop All'}).click();
    await expect(userPage).toHaveURL(/products/);   // 注意：正则不需要用引号包起来
    await expect(userPage.getByRole('heading', {name: 'Shop All'})).toBeVisible();

    // --------- 2 进入一个 product details page ----------
    await userPage.locator('.product-card-title').first().click();
    await expect(userPage).toHaveURL(/\/products\/.+/);
    await expect(userPage.locator('.section-product-details')).toBeVisible();

    // --------- 3 set and record the parameters ----------
    const name = (await userPage.locator('.block-title').locator('h1').textContent())?.trim() ?? '';

    // unitPrice 在没有折扣的情况下，取 regular price；在有折扣的情况下，取 sale price
    const pdpUnitPriceStr = await userPage.getByText('Sale price').locator('..').locator('p').last().textContent() ?? '';
    const pdpUnitPrice = parseFloat(pdpUnitPriceStr.replace(/[^0-9.]/g, ''));     // 去除货币符号

    // 定位 Color 下拉列表 [可选]；通常是已选取的。
    const colorListbox = userPage.getByRole('listbox', { name: 'Color' });
    let selectColor = '';
    const checkedColor = colorListbox.locator('input[name="Color"]:checked');

    if (await checkedColor.count() > 0) {
        selectColor = await checkedColor.getAttribute('value') ?? '';
    }


    // 定位 size 下拉列表 [可选]；通常是没有被选取的。
    const sizeDropdown = userPage.getByRole('group', { name: 'Size' });
    const sizeMenu = sizeDropdown.getByRole('menu');
    let selectSize = '';
    if (await sizeDropdown.count() > 0) {
        // 点击打开下拉
        await sizeDropdown.locator('button').click();
        // 找到第一个可用的 option input
        const firstSizeLabel = sizeDropdown.locator('label[role="menuitem"]:not(.cursor-not-allowed)').first();
        selectSize = (await firstSizeLabel.textContent())?.trim() ?? '';
        await firstSizeLabel.click();
        // 等待下拉列表关闭，否则会遮挡 quantity 的修改
        await sizeMenu.waitFor({ state: 'hidden' });
    }

    // 设置 Quantity
    const increaseBtn = userPage.getByRole('button', { name: 'Increase quantity' });
    await increaseBtn.click(); // 1 → 2

    const quantityInput = userPage.locator('#quantity');
    const qty = Number(await quantityInput.inputValue());

    console.log(`--- [4.2] name = ${name}, unitPrice = ${pdpUnitPrice}, quantity = ${qty}, color = ${selectColor}, size = ${selectSize}`)

    // --------- 4 点击 add to cart ----------
    const addButton = userPage.getByRole('button', {name: 'Add To Cart'});
    await expect(addButton).toBeVisible();
    await addButton.click()

    // --------- 5 verify the properties in cart ----------
    // 在点击 'add to cart' 之后，side panel 应该是会自动弹出的，这里要验证一下
    const sideCart = userPage.locator('#slideover-cart')
    await expect(sideCart).toBeVisible();
    
    const productItem = sideCart.locator('li.cart-line-item');

    // cart里只有一个商品
    expect(productItem).toHaveCount(1);

    // name match
    await expect(productItem.getByText(name, { exact: true })).toHaveCount(1);

    // unit price match
    const cartUnitPriceStr = (await productItem.locator('span').last().textContent())?.trim() ?? '';
    const cartUnitPrice = parseFloat(cartUnitPriceStr.replace(/[^0-9.]/g, ''));
    expect(cartUnitPrice).toEqual(pdpUnitPrice);

    // total price match
    const cartQuantity = Number(userPage.locator('#line_item_quantity').inputValue())
    const cartTotalPriceStr = (await userPage.locator('.shopping-cart-total-text').locator('span').textContent())?.trim() ?? '';
    const cartTotalPrice = parseFloat(cartTotalPriceStr.replace(/[^0-9.]/g, ''));

    expect(cartTotalPrice).toEqual(cartUnitPrice*qty)
});