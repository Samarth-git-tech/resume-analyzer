import { APIRequestContext, Browser, BrowserContext } from '@playwright/test';

export const PASSWORD = 'Demo@12345';

/** A fresh browser context logged in through the real login API (cookie stays in that context). */
export const loginAs = async (browser: Browser, email: string, baseURL: string): Promise<BrowserContext> => {
  const ctx = await browser.newContext({ baseURL });
  const res = await ctx.request.post('/api/auth/login', { data: { email, password: PASSWORD } });
  if (!res.ok()) throw new Error(`Login failed for ${email}: ${res.status()} ${await res.text()}`);
  return ctx;
};

export const json = async (req: Promise<import('@playwright/test').APIResponse>) => {
  const res = await req;
  return { status: res.status(), body: await res.json().catch(() => ({})) };
};

export type Api = APIRequestContext;
