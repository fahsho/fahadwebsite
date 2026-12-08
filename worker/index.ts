const MAX_NAME = 100;
const MAX_EMAIL = 254;
const MAX_MESSAGE = 5000;
const MAX_TOKEN = 2048;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= MAX_EMAIL;
}

function sanitizeHeader(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function verifyTurnstile(
  token: string,
  secret: string,
  expectedHostnames: Set<string>,
  remoteip?: string,
): Promise<boolean> {
  if (!token || token.length > MAX_TOKEN || expectedHostnames.size === 0 || !secret) {
    return false;
  }

  let result: {
    success?: boolean;
    action?: string;
    hostname?: string;
  };

  try {
    const body = new URLSearchParams({
      secret,
      response: token,
    });
    if (remoteip) body.set("remoteip", remoteip);

    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!response.ok) return false;
    result = await response.json();
  } catch {
    return false;
  }

  return (
    result.success === true &&
    result.action === "contact" &&
    typeof result.hostname === "string" &&
    expectedHostnames.has(result.hostname)
  );
}

async function handleContact(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405);
  }

  let payload: {
    name?: unknown;
    email?: unknown;
    message?: unknown;
    token?: unknown;
  };

  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const name = typeof payload.name === "string" ? sanitizeHeader(payload.name) : "";
  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  const message = typeof payload.message === "string" ? payload.message.trim() : "";
  const token = typeof payload.token === "string" ? payload.token : "";

  if (!name || name.length > MAX_NAME) {
    return json({ ok: false, error: "invalid_name" }, 400);
  }
  if (!isValidEmail(email)) {
    return json({ ok: false, error: "invalid_email" }, 400);
  }
  if (!message || message.length > MAX_MESSAGE) {
    return json({ ok: false, error: "invalid_message" }, 400);
  }

  const expectedHostnames = new Set(
    (env.TURNSTILE_HOSTNAMES ?? "")
      .split(",")
      .map((hostname) => hostname.trim())
      .filter(Boolean),
  );

  const remoteip =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    undefined;

  const verified = await verifyTurnstile(
    token,
    env.TURNSTILE_SECRET,
    expectedHostnames,
    remoteip,
  );

  if (!verified) {
    return json({ ok: false, error: "forbidden" }, 403);
  }

  const subject = `Site contact from ${name}`;
  const text = [
    `Name: ${name}`,
    `Email: ${email}`,
    "",
    message,
  ].join("\n");

  const html = `
    <p><strong>Name:</strong> ${escapeHtml(name)}</p>
    <p><strong>Email:</strong> ${escapeHtml(email)}</p>
    <p>${escapeHtml(message).replaceAll("\n", "<br />")}</p>
  `;

  try {
    await env.EMAIL.send({
      to: env.CONTACT_TO,
      from: { email: env.CONTACT_FROM, name: "Fahad Shoukat" },
      replyTo: { email, name },
      subject,
      text,
      html,
    });
  } catch (error) {
    const code =
      error instanceof Error && "code" in error
        ? String((error as { code?: unknown }).code)
        : undefined;
    console.error("contact_email_failed", { code, message: String(error) });
    return json({ ok: false, error: "send_failed" }, 502);
  }

  return json({ ok: true });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/contact") {
      return handleContact(request, env);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
