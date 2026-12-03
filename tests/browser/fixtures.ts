import { test as base } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
// Exercise the production build without opening a local listening socket.
export const test = base.extend<{ staticApp: void }>({
  staticApp: [async ({ context }, use) => {
    if (process.env.PLANNER_STATIC_TEST === '1') {
      await context.route('https://planner.test/**', async route => {
        const pathname = new URL(route.request().url()).pathname;
        const build = process.env.NEXT_BUILD_DIR || '.next';
        const root = path.resolve(build, 'static');
        const file = pathname === '/' ? path.resolve(build, 'server/app/index.html') : path.resolve(root, pathname.replace(/^\/_next\/static\//, ''));
        if (pathname !== '/' && (!pathname.startsWith('/_next/static/') || !file.startsWith(root + path.sep))) return route.fulfill({ status: 404 });
        try {
          const contentType = file.endsWith('.html') ? 'text/html' : file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream';
          await route.fulfill({ body: await readFile(file), contentType });
        } catch { await route.fulfill({ status: 404 }); }
      });
    }
    await use();
  }, { auto: true }],
});
export { expect, type Page } from '@playwright/test';

