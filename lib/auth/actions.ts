"use server";

import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { redis } from "@/lib/redis";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSessionToken, SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "@/lib/auth/session";

const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_LOCKOUT_SECONDS = 15 * 60;

async function assertNotRateLimited(email: string) {
  const attempts = Number(await redis.get("login-fail:" + email) ?? 0);
  if (attempts >= MAX_LOGIN_ATTEMPTS) redirect("/login?error=rate_limited");
}
async function recordLoginFailure(email: string) {
  const key = "login-fail:" + email;
  if (await redis.incr(key) === 1) await redis.expire(key, LOGIN_LOCKOUT_SECONDS);
}

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

async function setSessionCookie(userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, createSessionToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function setupAction(formData: FormData) {
  const existingUserCount = await db.user.count();
  if (existingUserCount > 0) {
    redirect("/login");
  }

  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    redirect("/setup?error=invalid");
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await db.$transaction(async (tx) => {
    // Serialize all first-account submissions, including those from other app instances.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(8172602)`;
    if (await tx.user.count()) return null;
    return tx.user.create({
      data: { email: parsed.data.email, passwordHash },
      select: { id: true },
    });
  }, { isolationLevel: "ReadCommitted" });

  if (!user) redirect("/login");
  await setSessionCookie(user.id);
  redirect("/dashboard/overview");
}

export async function loginAction(formData: FormData) {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    redirect("/login?error=invalid");
  }

  await assertNotRateLimited(parsed.data.email);
  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    await recordLoginFailure(parsed.data.email);
    redirect("/login?error=invalid");
  }
  await redis.del("login-fail:" + parsed.data.email);

  await setSessionCookie(user.id);
  redirect("/dashboard/overview");
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  redirect("/login");
}
