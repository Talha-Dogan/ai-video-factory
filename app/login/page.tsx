import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginAction } from "@/lib/auth/actions";
import Aurora from "@/components/react-bits/Aurora";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const userCount = await db.user.count();
  if (userCount === 0) {
    redirect("/setup");
  }

  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard/overview");
  }

  const { error } = await searchParams;

  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden p-6">
      <div className="absolute inset-0 -z-10">
        <Aurora
          colorStops={["#d99a4e", "#5fa86b", "#d99a4e"]}
          amplitude={1}
          blend={0.5}
          glow={0.5}
          brightness={0.6}
          opacity={0.4}
          intro={false}
        />
      </div>
      <div className="w-full max-w-sm rounded-lg border border-border bg-surface p-8">
        <h1 className="text-lg font-semibold text-text">AI Video Factory</h1>
        <p className="mt-1 text-sm text-text-dim">Yönetim paneline giriş yapın</p>

        <form action={loginAction} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="mb-1 block text-xs text-text-dim">
              E-posta
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              className="w-full rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-text outline-none focus:border-accent"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-xs text-text-dim">
              Şifre
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              className="w-full rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-text outline-none focus:border-accent"
            />
          </div>

          {error === "rate_limited" && (
            <p className="text-sm text-danger">Çok fazla başarısız deneme. 15 dakika sonra tekrar deneyin.</p>
          )}
          {error && error !== "rate_limited" && (
            <p className="text-sm text-danger">E-posta veya şifre yanlış.</p>
          )}

          <button
            type="submit"
            className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-foreground hover:opacity-90"
          >
            Giriş yap
          </button>
        </form>
      </div>
    </main>
  );
}
