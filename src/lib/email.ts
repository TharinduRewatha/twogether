export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#fdf8f4;font-family:Helvetica,Arial,sans-serif;color:#3b2a4a">
  <div style="max-width:520px;margin:32px auto;background:#fff;border-radius:20px;padding:32px;box-shadow:0 10px 40px rgba(180,120,180,.15)">
    <div style="font-size:22px;font-weight:700;color:#b04a86">Twogether 💞</div>
    <h1 style="font-size:20px;margin:24px 0 8px">${escape(title)}</h1>
    <p style="line-height:1.6">${escape(body)}</p>
    ${cta ? `<p style="margin:28px 0"><a href="${cta.url}" style="background:linear-gradient(90deg,#ec7fb1,#a68bf0);color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600">${escape(cta.label)}</a></p><p style="font-size:12px;color:#8a7a95">Or paste this link: ${cta.url}</p>` : ""}
    <p style="font-size:12px;color:#8a7a95;margin-top:32px">Made with love for all the lovers in the world.</p>
  </div></body></html>`;
}

export async function sendEmail(to: string, subject: string, title: string, body: string, cta?: { label: string; url: string }) {
  const html = layout(title, body, cta);
  if (!process.env.SMTP_HOST) {
    console.log(`\n📧 [email:dev] To: ${to}\n   Subject: ${subject}\n   ${body}${cta ? `\n   ${cta.label}: ${cta.url}` : ""}\n`);
    return;
  }
  const nodemailer = await import("nodemailer");
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  });
  await transport.sendMail({ from: process.env.EMAIL_FROM || "Twogether <no-reply@example.com>", to, subject, html, text: `${title}\n\n${body}${cta ? `\n\n${cta.url}` : ""}` });
}
