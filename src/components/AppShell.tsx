"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { config } from "../lib/config";
import { canView, roleLabel, ROLE_ORDER, type ModuleKey } from "../lib/permissions";
import { useApp } from "./AppProvider";
import { Avatar, Icon, type IconName } from "./ui";

const NAV_ITEMS: { href: string; label: string; icon: IconName; mod: ModuleKey }[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", mod: "dashboard" },
  { href: "/agenda", label: "Agenda", icon: "calendar", mod: "agenda" },
  { href: "/anggota", label: "Anggota & Struktur", icon: "users", mod: "anggota" },
  { href: "/program-kerja", label: "Program Kerja", icon: "target", mod: "program" },
  { href: "/bidang", label: "Bidang", icon: "layers", mod: "bidang" },
  { href: "/keuangan", label: "Keuangan", icon: "wallet", mod: "keuangan" },
  { href: "/materi", label: "Materi Safari DK", icon: "book", mod: "materi" },
  { href: "/surat", label: "Surat & Template", icon: "mail", mod: "surat" },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const {
    loaded,
    currentUser,
    accountMissing,
    data,
    logout,
    bidangName,
  } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Belum masuk -> arahkan ke halaman masuk.
  useEffect(() => {
    if (loaded && !currentUser) router.replace("/login");
  }, [loaded, currentUser, router]);

  // Tutup menu seluler saat pindah halaman.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Halaman yang tidak boleh dilihat peran ini -> arahkan ke dashboard.
  useEffect(() => {
    if (!loaded || !currentUser) return;
    const item = NAV_ITEMS.find(
      (nav) => pathname === nav.href || pathname.startsWith(`${nav.href}/`)
    );
    if (pathname === "/riwayat" && currentUser.role !== "admin") router.replace("/dashboard");
    if (!item) return;
    if (!canView(currentUser.role, item.mod) || !config.modules[item.mod]) {
      router.replace("/dashboard");
    }
  }, [pathname, loaded, currentUser, router]);

  if (loaded && accountMissing) {
    return (
      <div className="splash" style={{ flexDirection: "column", gap: 12, textAlign: "center", padding: 24 }}>
        <strong>Akun Anda belum terdaftar sebagai anggota.</strong>
        <span>Hubungi Admin organisasi. Akun login ada, tetapi data anggotanya belum dibuat atau sudah dihapus.</span>
        <button type="button" className="btn btn-primary" onClick={async () => { await logout(); router.replace("/login"); }}>
          Keluar
        </button>
      </div>
    );
  }

  if (!loaded || !currentUser) {
    return (
      <div className="splash">
        <span className="spinner" aria-hidden="true" />
        <span>Memuat aplikasi...</span>
      </div>
    );
  }

  const items = NAV_ITEMS.filter(
    (item) => canView(currentUser.role, item.mod) && config.modules[item.mod]
  );

  const roleLine = `${roleLabel(currentUser.role)}${
    currentUser.role === "ketua_bidang" && currentUser.bidangId
      ? ` · ${bidangName(currentUser.bidangId)}`
      : ""
  }`;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <Link href="/dashboard" className="brand">
          <span className="brand-mark">
            <Icon name="layers" size={21} />
          </span>
          <span className="brand-text">
            <strong>{config.orgName}</strong>
            <small>{config.period}</small>
          </span>
        </Link>

        <div className="nav-label">Menu</div>
        <nav className="nav">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <div key={item.href}>
                <Link href={item.href} className={`nav-link ${active ? "active" : ""}`}>
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                </Link>
                {item.href === "/bidang" ? (
                  <div className="nav-sub">
                    {data.bidang.map((bidang) => (
                      <Link
                        key={bidang.id}
                        href={`/bidang/${bidang.id}`}
                        className={`nav-sublink ${pathname === `/bidang/${bidang.id}` ? "active" : ""}`}
                      >
                        <span className="bidang-dot" style={{ background: bidang.color }} />
                        {bidang.name}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
          <div className="nav-label" style={{ marginTop: 14 }}>
            Lainnya
          </div>
          {currentUser.role === "admin" ? (
            <Link href="/riwayat" className={`nav-link ${pathname === "/riwayat" ? "active" : ""}`}>
              <Icon name="history" size={18} />
              <span>Riwayat Perubahan</span>
            </Link>
          ) : null}
          <Link href="/profil" className={`nav-link ${pathname === "/profil" ? "active" : ""}`}>
            <Icon name="user" size={18} />
            <span>Profil Saya</span>
          </Link>
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-user">
          <Avatar name={currentUser.name} photo={currentUser.photo} size={38} />
          <div className="sidebar-user-info">
            <strong>{currentUser.name}</strong>
            <span>{roleLine}</span>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-outline btn-sm btn-block"
          onClick={async () => {
            await logout();
            router.replace("/login");
          }}
        >
          <Icon name="logout" size={15} />
          Keluar
        </button>
      </aside>

      <button
        type="button"
        className={`sidebar-backdrop ${mobileOpen ? "show" : ""}`}
        aria-label="Tutup menu"
        onClick={() => setMobileOpen(false)}
      />

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu"
              aria-label="Buka menu"
              onClick={() => setMobileOpen(true)}
            >
              <Icon name="menu" size={20} />
            </button>
            <span className="topbar-note">
              <span className="live-dot" />
              {config.orgName}
            </span>
          </div>
          <div className="topbar-right">
            <span className="topbar-user">{currentUser.name}</span>
          </div>
        </header>

        <main className="content">{children}</main>
      </div>

    </div>
  );
}
