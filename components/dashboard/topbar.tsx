import { LogOut } from "lucide-react";
import { logoutAction } from "@/lib/auth/actions";

export function Topbar({ userLabel }: { userLabel: string }) {
  return (
    <header className="flex items-center justify-between border-b border-border bg-surface px-6 py-3">
      <div />
      <div className="flex items-center gap-3">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-2 text-xs font-medium text-text-dim">
          {userLabel.charAt(0).toUpperCase()}
        </span>
        <span className="text-sm text-text-dim">{userLabel}</span>
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs text-text-dim transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text"
          >
            <LogOut className="h-3.5 w-3.5" />
            Çıkış yap
          </button>
        </form>
      </div>
    </header>
  );
}
