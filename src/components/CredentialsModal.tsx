"use client";

import { useState } from "react";
import { Icon, Modal } from "./ui";

export function randomPassword(length = 10) {
  const chars = "abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRTUVWXYZ2346789";
  const bytes = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(bytes, (n) => chars[n % chars.length]).join("");
}

// Menampilkan kata sandi baru SATU KALI. Setelah ditutup, sandi tidak dapat dilihat lagi.
export function CredentialsModal({
  name,
  email,
  password,
  onClose,
}: {
  name: string;
  email?: string;
  password: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const text = `${email ? `Email: ${email}\n` : ""}Kata sandi: ${password}`;
  return (
    <Modal open onClose={onClose} title="Catat Kata Sandi Sekarang" subtitle={`Akun ${name}`} size="sm">
      <div className="notice" style={{ marginBottom: 14 }}>
        <Icon name="info" size={16} />
        <span>Kata sandi ini hanya tampil sekali dan tidak dapat dilihat lagi setelah jendela ditutup. Berikan kepada anggota yang bersangkutan.</span>
      </div>
      <div className="credential-box">
        {email ? (
          <div>
            <span>Email</span>
            <strong>{email}</strong>
          </div>
        ) : null}
        <div>
          <span>Kata sandi</span>
          <strong className="mono">{password}</strong>
        </div>
      </div>
      <div className="form-actions end">
        <button
          type="button"
          className="btn btn-outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          <Icon name="clipboard" size={15} />
          {copied ? "Tersalin" : "Salin"}
        </button>
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Sudah saya catat
        </button>
      </div>
    </Modal>
  );
}
