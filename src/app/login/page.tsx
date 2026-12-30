"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useApp } from "../../components/AppProvider";
import { Icon } from "../../components/ui";
import { config } from "../../lib/config";
import { roleLabel, ROLE_ORDER, type Role } from "../../lib/permissions";

const FEATURES = [
  "Data anggota, program kerja, keuangan, dan surat tersusun rapi.",
  "Hak akses tiap peran diatur otomatis.",
  "Akun dibuat oleh Admin organisasi.",
];

export default function LoginPage() {
  const { loaded, configured, login, currentUser } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loaded && currentUser) router.replace("/dashboard");
  }, [loaded, currentUser, router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Email dan kata sandi wajib diisi.");
      return;
    }
    setBusy(true);
    const problem = await login(email, password);
    setBusy(false);
    if (problem) {
      setError(problem);
      return;
    }
    router.replace("/dashboard");
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <aside className="auth-side">
          <div className="auth-brand">
            <span className="brand-mark">
              <Icon name="layers" size={21} />
            </span>
            <span>{config.appName}</span>
          </div>
          <h2>Kelola organisasi dalam satu tempat.</h2>
          <p className="auth-side-lead">
            {config.orgName} — {config.period}
          </p>
          <ul className="auth-features">
            {FEATURES.map((feature) => (
              <li key={feature}>
                <span className="feat-check">
                  <Icon name="check" size={13} />
                </span>
                {feature}
              </li>
            ))}
          </ul>
          <div className="auth-roles">
            {ROLE_ORDER.map((role: Role) => (
              <span className="auth-role-chip" key={role}>
                {roleLabel(role)}
              </span>
            ))}
          </div>
        </aside>

        <section className="auth-form">
          <h1>Masuk ke aplikasi</h1>
          <p className="auth-lead">
            Gunakan email dan kata sandi yang diberikan Admin. Lupa sandi? Minta Admin mengaturnya
            ulang.
          </p>

          {!configured ? (
            <div className="form-error" role="alert">
              <Icon name="info" size={15} />
              <span>
                Aplikasi belum tersambung ke Supabase. Isi <strong>supabase.url</strong> dan{" "}
                <strong>supabase.publishableKey</strong> di <strong>src/lib/config.ts</strong>, lalu
                deploy ulang.
              </span>
            </div>
          ) : null}

          {error ? (
            <div className="form-error" role="alert">
              <Icon name="info" size={15} />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                placeholder="nama@organisasi.id"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError("");
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Kata sandi</label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError("");
                }}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={!loaded || !configured || busy}>
              {busy ? "Memeriksa..." : "Masuk"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
