"use client";

import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { Coffee, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        router.push("/");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.message ?? "حدث خطأ، حاول مرة ثانية");
      }
    } catch {
      setError("تعذّر الاتصال، حاول مرة ثانية");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-[#faf6f6] to-[#f0e0e0]">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-[image:var(--primary-gradient)] text-primary-foreground flex items-center justify-center shadow-[var(--shadow-lg)] mb-4">
            <Coffee size={32} />
          </div>
          <h1 className="text-2xl font-extrabold text-foreground">الطيب كافيه</h1>
          <p className="text-muted-foreground mt-1">نظام إدارة المبيعات والديون</p>
        </div>

        <form
          onSubmit={onSubmit}
          className="bg-card rounded-[calc(var(--radius)+4px)] border border-border shadow-sm p-6 space-y-4"
        >
          <div>
            <Label htmlFor="pw">كلمة السر</Label>
            <Input
              id="pw"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoFocus
            />
          </div>

          {error && (
            <p className="text-danger text-sm font-semibold bg-danger-bg rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={loading || !password}
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={18} /> جارٍ الدخول…
              </>
            ) : (
              "دخول"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
