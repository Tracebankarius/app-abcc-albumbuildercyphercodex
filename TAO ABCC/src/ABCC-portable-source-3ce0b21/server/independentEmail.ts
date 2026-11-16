type IndependentEmail = { to: string; subject: string; html: string };

export function isIndependentEmailDeliveryConfigured() {
  return Boolean(process.env.ABCC_EMAIL_PROVIDER_KEY && process.env.ABCC_EMAIL_FROM && process.env.PUBLIC_APP_ORIGIN);
}

export async function sendIndependentEmail(message: IndependentEmail) {
  const apiKey = process.env.ABCC_EMAIL_PROVIDER_KEY;
  const from = process.env.ABCC_EMAIL_FROM;
  if (!apiKey || !from) throw new Error("Independent email delivery is not configured.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [message.to], subject: message.subject, html: message.html }),
  });
  if (!response.ok) throw new Error("Independent email delivery could not be completed.");
}

export function independentEmailLink(path: string, token: string) {
  const origin = process.env.PUBLIC_APP_ORIGIN;
  if (!origin) throw new Error("Independent email delivery is not configured.");
  const url = new URL(path, origin);
  url.searchParams.set("token", token);
  return url.toString();
}

export function verificationEmail(to: string, token: string) {
  const link = independentEmailLink("/sign-in/verify", token);
  return { to, subject: "Verify your ABCC creator email", html: `<p>Confirm this email to activate your ABCC creator account.</p><p><a href="${link}">Verify email</a></p><p>This link expires in 20 minutes.</p>` };
}

export function resetEmail(to: string, token: string) {
  const link = independentEmailLink("/sign-in/reset", token);
  return { to, subject: "Reset your ABCC PIN", html: `<p>Use this one-time link to choose a new four-digit ABCC PIN.</p><p><a href="${link}">Reset PIN</a></p><p>This link expires in 20 minutes. If you did not request it, you can ignore this message.</p>` };
}
