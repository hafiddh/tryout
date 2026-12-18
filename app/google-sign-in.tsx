"use client";

import { useRouter } from "next/navigation";
import Script from "next/script";
import { useRef, useState, useTransition } from "react";
import { signInWithGoogle } from "@/app/actions/auth";

type GoogleAccountsId = {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: string;
      size?: string;
      text?: string;
      locale?: string;
      width?: number;
    },
  ) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

export function GoogleSignIn() {
  const router = useRouter();
  const tombolRef = useRef<HTMLDivElement>(null);
  const sudahRender = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  function init() {
    const google = window.google;
    const parent = tombolRef.current;
    if (!google || !parent || !clientId || sudahRender.current) return;
    sudahRender.current = true;

    google.accounts.id.initialize({
      client_id: clientId,
      callback: ({ credential }) => {
        if (!credential) {
          setError("Gagal masuk dengan Google. Coba lagi.");
          return;
        }
        setError(null);
        startTransition(async () => {
          const hasil = await signInWithGoogle(credential);
          if ("error" in hasil) {
            setError(hasil.error);
            return;
          }
          router.refresh();
        });
      },
    });

    google.accounts.id.renderButton(parent, {
      theme: "outline",
      size: "large",
      text: "signin_with",
      locale: "id",
      width: Math.min(400, parent.clientWidth || 320),
    });
  }

  if (!clientId) {
    return (
      <p className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-muted">
        NEXT_PUBLIC_GOOGLE_CLIENT_ID belum diatur di .env.local.
      </p>
    );
  }

  return (
    <div>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={init}
        onLoad={init}
      />
      <div
        ref={tombolRef}
        className={`flex min-h-12 justify-center transition ${
          pending ? "pointer-events-none opacity-60" : ""
        }`}
      />
      {pending && (
        <p role="status" className="mt-2 text-center text-xs text-muted">
          Memeriksa akun…
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-wrong-border bg-wrong-bg px-4 py-3 text-sm text-wrong"
        >
          {error}
        </p>
      )}
    </div>
  );
}
