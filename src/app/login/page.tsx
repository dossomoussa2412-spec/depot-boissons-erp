"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Beer, Lock, User, AlertCircle } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Échec de connexion.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-orange-950 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        <div className="bg-slate-900 px-6 py-7 text-center">
          <div className="w-14 h-14 mx-auto rounded-xl bg-orange-500 flex items-center justify-center text-white shadow-lg mb-3">
            <Beer className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold text-white">Dépôt Ivoire Boissons</h1>
          <p className="text-sm text-slate-300 mt-1">
            ERP Commercial, Emballages &amp; RH — Abidjan
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Identifiant ou Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="ex: admin ou admin@depot-abidjan.ci"
                required
                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Mot de passe
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors shadow-sm"
          >
            {loading ? "Connexion en cours..." : "Se connecter"}
          </button>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600 space-y-1">
            <div className="font-semibold text-slate-700">Comptes de démonstration :</div>
            <div>• Gérant / Admin : <code className="bg-white px-1 rounded border">admin</code> / <code className="bg-white px-1 rounded border">Admin123!</code></div>
            <div>• Caissier (accès restreint) : <code className="bg-white px-1 rounded border">caissier</code> / <code className="bg-white px-1 rounded border">Caisse123!</code></div>
            <div>• Responsable RH : <code className="bg-white px-1 rounded border">rh</code> / <code className="bg-white px-1 rounded border">Rh123456!</code></div>
            <div>• Magasinier / Stock : <code className="bg-white px-1 rounded border">stock</code> / <code className="bg-white px-1 rounded border">Stock123!</code></div>
          </div>
        </form>
      </div>
    </div>
  );
}
