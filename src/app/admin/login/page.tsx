import { redirect } from "next/navigation";

import { LoginForm } from "@/components/admin/login-form";
import { adminConfigError, isAdmin } from "@/lib/admin/session";

export default async function AdminLoginPage() {
  if (await isAdmin()) redirect("/admin");
  const configError = adminConfigError();
  return (
    <div className="mx-auto w-full max-w-sm space-y-5 px-4 py-10 text-zinc-100">
      <h1 className="text-xl font-semibold">Loot Drop admin</h1>
      {configError ? (
        <p role="alert" className="text-sm text-red-400">
          The admin page is disabled on this server: {configError}. See <code>.env.example</code>.
        </p>
      ) : (
        <LoginForm />
      )}
    </div>
  );
}
