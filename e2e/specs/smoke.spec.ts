// specs/smoke.spec.ts
import { test, expect } from '@playwright/test';

test('smoke - trigger global setup', async () => {
    expect(true).toBe(true);
});
