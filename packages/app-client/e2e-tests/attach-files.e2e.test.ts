import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';

test('Can attach the same file again after removing it', async ({ page }) => {
  await page.goto('/');

  const fileInput = page.locator('input[type="file"]');
  const file = { name: 'hello.txt', mimeType: 'text/plain', buffer: Buffer.from('Hello, World!') };

  await fileInput.setInputFiles(file);
  await expect(page.getByTitle('hello.txt')).toBeVisible();

  // Browsers do not fire a "change" event when the selected file is the same as the input's current value,
  // so the input must be cleared after each selection for the same file to be attachable again
  await expect(fileInput).toHaveValue('');

  await page.getByTitle('hello.txt').locator('..').getByRole('button').click();
  await expect(page.getByTitle('hello.txt')).toBeHidden();

  await fileInput.setInputFiles(file);
  await expect(page.getByTitle('hello.txt')).toBeVisible();
});
