"use client";

import Script from "next/script";
import { type FormEvent, useRef, useState } from "react";

const TURNSTILE_SITEKEY = "0x4AAAAAAGlN2FAJafGdgDM5";

type TurnstileWidgetId = string;
type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
      theme?: "light" | "dark" | "auto";
    },
  ) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

type Status = "idle" | "submitting" | "success" | "error";

export function ContactForm() {
  const turnstileContainer = useRef<HTMLDivElement>(null);
  const widgetId = useRef<TurnstileWidgetId | null>(null);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  function renderTurnstile() {
    if (!window.turnstile || !turnstileContainer.current || widgetId.current !== null) {
      return;
    }

    widgetId.current = window.turnstile.render(turnstileContainer.current, {
      sitekey: TURNSTILE_SITEKEY,
      action: "contact",
      theme: "auto",
      callback: setToken,
      "expired-callback": () => setToken(""),
      "error-callback": () => setToken(""),
    });
  }

  function resetTurnstile() {
    if (widgetId.current !== null && window.turnstile) {
      window.turnstile.reset(widgetId.current);
    }
    setToken("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || status === "submitting") return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();

    setStatus("submitting");
    setError(null);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, message, token }),
      });

      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;

      if (!response.ok || data?.ok !== true) {
        throw new Error(data?.error ?? "send_failed");
      }

      form.reset();
      setStatus("success");
    } catch {
      setStatus("error");
      setError("Couldn’t send that. Try again in a moment.");
    } finally {
      resetTurnstile();
    }
  }

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderTurnstile}
      />

      <form onSubmit={handleSubmit} className="mt-12 max-w-xl space-y-6">
        <div>
          <h2 className="text-3xl font-medium tracking-tight">Contact</h2>
          <p className="mt-3 text-lg text-muted leading-relaxed">
            Send a note. I’ll get back to you by email.
          </p>
        </div>

        <label className="block space-y-2">
          <span className="text-[15px] text-muted">Name</span>
          <input
            name="name"
            type="text"
            required
            maxLength={100}
            autoComplete="name"
            className="w-full bg-transparent border-b border-rule px-0 py-3 text-lg outline-none focus:border-accent transition-colors"
          />
        </label>

        <label className="block space-y-2">
          <span className="text-[15px] text-muted">Email</span>
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            className="w-full bg-transparent border-b border-rule px-0 py-3 text-lg outline-none focus:border-accent transition-colors"
          />
        </label>

        <label className="block space-y-2">
          <span className="text-[15px] text-muted">Message</span>
          <textarea
            name="message"
            required
            maxLength={5000}
            rows={5}
            className="w-full bg-transparent border-b border-rule px-0 py-3 text-lg outline-none focus:border-accent transition-colors resize-y min-h-[8rem]"
          />
        </label>

        <div ref={turnstileContainer} />

        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <button
            type="submit"
            disabled={!token || status === "submitting"}
            className="inline-flex items-center justify-center bg-foreground text-background px-6 py-3 text-[15px] tracking-wide hover:bg-accent disabled:opacity-40 disabled:hover:bg-foreground transition-colors"
          >
            {status === "submitting" ? "Sending…" : "Send message"}
          </button>

          {status === "success" && (
            <p className="text-[15px] text-muted">Sent. I’ll reply soon.</p>
          )}
          {status === "error" && error && (
            <p className="text-[15px] text-accent">{error}</p>
          )}
        </div>
      </form>
    </>
  );
}
