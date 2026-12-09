import { expect, test, type Page } from "@playwright/test";
import { ensureBootstrapAdmin, prisma } from "./helpers/db";

const ADMIN_URL = process.env.ADMIN_URL ?? "http://localhost:3000";
const WATER_URL = process.env.WATER_URL ?? "http://localhost:3001";
const SANITATION_URL = process.env.SANITATION_URL ?? "http://localhost:3002";
const VILLAGES_URL = process.env.VILLAGES_URL ?? "http://localhost:3003";
const MONITORING_URL = process.env.MONITORING_URL ?? "http://localhost:3004";
const FINANCE_URL = process.env.FINANCE_URL ?? "http://localhost:3005";
const GIS_URL = process.env.GIS_URL ?? "http://localhost:3006";
const API_URL = process.env.API_URL ?? "http://localhost:4000";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "e2e-admin@example.gov.pk";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "LocalDevAdmin!2026#1";

const APPS = [
  { name: "Central Administration", url: ADMIN_URL, heading: "Central Administration" },
  { name: "Water Supply Management", url: WATER_URL, heading: "Water Supply Management" },
  { name: "Sanitation Management", url: SANITATION_URL, heading: "Sanitation Management" },
  { name: "Village and Community Management", url: VILLAGES_URL, heading: "Village and Community Management" },
  { name: "Project Monitoring and Reporting", url: MONITORING_URL, heading: "Project Monitoring and Reporting" },
  { name: "Finance and Procurement", url: FINANCE_URL, heading: "Finance and Procurement" },
  { name: "GIS Infrastructure Mapping", url: GIS_URL, heading: "GIS Infrastructure Mapping" },
] as const;

test.beforeAll(async () => {
  await ensureBootstrapAdmin({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

async function login(page: Page, email = ADMIN_EMAIL, password = ADMIN_PASSWORD) {
  await page.goto(`${ADMIN_URL}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("redirects anonymous user to central login and returns after sign-in", async ({ page }) => {
  await page.goto(`${WATER_URL}/`);
  await expect(page).toHaveURL(new RegExp(`^${ADMIN_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/login\\?returnTo=`));
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(`${WATER_URL}/`);
  await expect(page.getByRole("heading", { name: "Water Supply Management" })).toBeVisible();
  await expect(page.getByText("Signed in as", { exact: false })).toBeVisible();
});

test("shows an error for invalid credentials", async ({ page }) => {
  await login(page, ADMIN_EMAIL, "WrongPassword!2026");
  await expect(page.locator('p[role="alert"]')).toContainText(/invalid email or password/i);
  await expect(page).toHaveURL(new RegExp(`/login`));
});

test("central admin dashboard shows signed-in identity and sign out works", async ({ page }) => {
  await login(page);
  await expect(page).toHaveURL(`${ADMIN_URL}/`);
  await expect(page.getByRole("heading", { name: "Central Administration" })).toBeVisible();
  await expect(page.getByText(ADMIN_EMAIL)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(new RegExp(`/login`));
  await page.goto(`${ADMIN_URL}/`);
  await expect(page).toHaveURL(new RegExp(`/login`));
});

test("password reset flow works end-to-end and revokes old password", async ({ page, request }) => {
  const oldPassword = "ResetE2E!2026#1";
  const newPassword = "ResetE2E!2026#2";
  const email = `e2e-reset-${Date.now()}@example.gov.pk`;
  await ensureBootstrapAdmin({ email, password: oldPassword });

  // request reset via UI (confirms generic response)
  await page.goto(`${ADMIN_URL}/forgot-password`);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText(/if an account exists/i)).toBeVisible();

  // obtain a reset token via the non-production API (AUTH_EXPOSE_RESET_TOKEN=true)
  const csrfResp = await request.get(`${API_URL}/api/v1/auth/csrf`);
  expect(csrfResp.ok()).toBeTruthy();
  const csrf = (await csrfResp.json()).data.token as string;
  const setCookie = csrfResp
    .headersArray()
    .filter((h) => h.name.toLowerCase() === "set-cookie")
    .map((h) => h.value);
  const csrfCookie = setCookie.find((c) => c.startsWith("prswssp_csrf="))?.split(";")[0] ?? "";

  const apiEmail = `e2e-reset-api-${Date.now()}@example.gov.pk`;
  await ensureBootstrapAdmin({ email: apiEmail, password: oldPassword });
  const forgotResp = await request.post(`${API_URL}/api/v1/auth/forgot-password`, {
    headers: { "x-csrf-token": csrf, cookie: csrfCookie },
    data: { email: apiEmail },
  });
  expect(forgotResp.status()).toBe(202);
  const forgotBody = await forgotResp.json();
  const token = forgotBody.data.resetToken as string;
  expect(token).toBeTruthy();

  await page.goto(`${ADMIN_URL}/reset-password?token=${encodeURIComponent(token)}`);
  await page.getByLabel("New password", { exact: true }).fill(newPassword);
  await page.getByLabel("Confirm new password", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(page.getByText(/password has been reset/i)).toBeVisible();

  // new password works
  await page.goto(`${ADMIN_URL}/login`);
  await page.getByLabel("Email").fill(apiEmail);
  await page.getByLabel("Password").fill(newPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(`${ADMIN_URL}/`);

  // old password fails
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(new RegExp(`/login`));
  await page.getByLabel("Email").fill(apiEmail);
  await page.getByLabel("Password").fill(oldPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator('p[role="alert"]')).toContainText(/invalid email or password/i);
});

test("SSO grants access to all seven applications after one login", async ({ page }) => {
  await login(page);
  await expect(page).toHaveURL(`${ADMIN_URL}/`);

  for (const app of APPS) {
    await page.goto(`${app.url}/`);
    await expect(page).toHaveURL(`${app.url}/`);
    await expect(page.getByRole("heading", { level: 1, name: app.heading, exact: true })).toBeVisible();
    await expect(page.getByText("Signed in as", { exact: false })).toBeVisible();
    await expect(page.getByText("Access not granted")).toHaveCount(0);
  }
});
