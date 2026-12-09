import nodemailer, { Transporter } from 'nodemailer';
import { ReviewerAchievement, ReviewerSummary, User } from '../../src/types.js';
import { IS_PRODUCTION } from '../config/env.js';

/*
 * Outgoing email. Callers send in the background (see server/utils/background.ts),
 * so nothing here slows a response. Failures are logged on the server only:
 * no address or SMTP detail is ever returned to the client.
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** The APP_URL origin, used to build links in emails. */
export function getSafeBaseUrl(): string {
  const raw = (process.env.APP_URL || '').trim();
  if (!raw) return 'http://localhost:3000';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fallback below if malformed
  }
  return 'http://localhost:3000';
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

let transporter: Transporter | null = null;
let transporterKey = '';

/**
 * One transporter for the whole process, created on first use. It is rebuilt
 * only if the SMTP settings change.
 */
function getTransporter(): Transporter {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const parsedPort = Number(process.env.SMTP_PORT || 587);
  const port = Number.isFinite(parsedPort) ? parsedPort : 587;

  const key = [host, port, user, pass].join('\n');
  if (!transporter || key !== transporterKey) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    transporterKey = key;
  }
  return transporter;
}

type SendResult = { sent: boolean; mode: 'smtp' | 'preview' | 'skipped' };

/**
 * Sends one email, or logs a preview line when SMTP isn't configured.
 * `previewDetail` is added to that line outside production only.
 */
async function send(
  kind: string,
  recipient: User,
  message: { subject: string; text: string; html: string },
  previewDetail?: string
): Promise<SendResult> {
  const to = recipient.email?.trim();
  if (!to) return { sent: false, mode: 'skipped' };

  if (!isSmtpConfigured()) {
    const detail = previewDetail && !IS_PRODUCTION ? ` | ${previewDetail}` : '';
    console.info(`[${kind} preview] user ${recipient.id} | ${message.subject}${detail}`);
    return { sent: false, mode: 'preview' };
  }

  try {
    await getTransporter().sendMail({
      from: process.env.EMAIL_FROM?.trim() || process.env.SMTP_USER?.trim(),
      to,
      ...message,
    });
    return { sent: true, mode: 'smtp' };
  } catch (err) {
    console.error(`Failed to send ${kind.toLowerCase()} email to user ${recipient.id}:`, err);
    return { sent: false, mode: 'preview' };
  }
}

function layout(innerHtml: string): string {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #F8F9FA; padding: 32px 16px; color: #111827;">
      <div style="max-width: 520px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 16px; padding: 28px;">
        <div style="font-size: 13px; font-weight: 700; color: #4F46E5; margin-bottom: 12px;">Show Your Work</div>
        ${innerHtml}
      </div>
    </div>
  `.trim();
}

function button(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" style="display: inline-block; background: #4F46E5; color: #FFFFFF; text-decoration: none; font-size: 13px; font-weight: 600; padding: 10px 18px; border-radius: 999px;">${escapeHtml(label)}</a>`;
}

/**
 * One email per mark, listing every achievement that mark unlocked.
 * Skipped when the reviewer has no email or turned achievement emails off.
 */
export async function sendAchievementEmail(params: {
  recipient: User;
  achievements: ReviewerAchievement[];
  summary: ReviewerSummary;
  projectTitle: string;
}): Promise<SendResult> {
  const { recipient, achievements, summary, projectTitle } = params;
  if (achievements.length === 0 || recipient.emailNotifications === false) {
    return { sent: false, mode: 'skipped' };
  }

  const profileUrl = `${getSafeBaseUrl()}/#profile/${encodeURIComponent(recipient.id)}`;
  const single = achievements.length === 1;
  const subject = single
    ? `Achievement unlocked on Show Your Work: ${achievements[0].title}`
    : `${achievements.length} achievements unlocked on Show Your Work`;
  const heading = single
    ? `Achievement unlocked: ${achievements[0].title}`
    : `You unlocked ${achievements.length} achievements`;

  const creatorWord = summary.uniqueCreatorsHelped === 1 ? 'person' : 'people';
  const impactLine =
    summary.improvedCount > 0
      ? `${summary.uniqueCreatorsHelped} ${creatorWord} got their work closer to portfolio-ready standard because of your feedback.`
      : `${summary.uniqueCreatorsHelped} ${creatorWord} found your reviews helpful.`;

  const text = [
    `Hi ${recipient.name},`,
    '',
    single
      ? 'You unlocked a new reviewer achievement on Show Your Work:'
      : 'You unlocked new reviewer achievements on Show Your Work:',
    ...achievements.map((a) => `- ${a.title}: ${a.description}`),
    '',
    `Triggered by your review on "${projectTitle}".`,
    impactLine,
    `Total reputation: ${summary.totalPoints} pts across ${summary.totalMarkedCount} marked reviews.`,
    '',
    `View & share your profile: ${profileUrl}`,
  ].join('\n');

  const list = achievements
    .map(
      (a) => `
        <li style="margin: 0 0 10px 0;">
          <div style="font-size: 14px; font-weight: 600; color: #111827;">${escapeHtml(a.title)}</div>
          <div style="font-size: 13px; line-height: 1.5; color: #4B5563;">${escapeHtml(a.description)}</div>
        </li>`
    )
    .join('');

  const html = layout(`
    <h1 style="font-size: 20px; line-height: 1.3; margin: 0 0 14px 0; color: #111827;">${escapeHtml(heading)}</h1>
    <ul style="list-style: none; padding: 0; margin: 0 0 18px 0;">${list}</ul>
    <div style="background: #F8F9FA; border: 1px solid #E5E7EB; border-radius: 12px; padding: 14px 16px; margin-bottom: 20px;">
      <div style="font-size: 13px; font-weight: 600; color: #111827; margin-bottom: 4px;">${escapeHtml(impactLine)}</div>
      <div style="font-size: 12px; color: #6B7280;">Triggered on “${escapeHtml(projectTitle)}” · ${summary.totalPoints} total pts</div>
    </div>
    ${button(profileUrl, 'View & Share Recognition')}
  `);

  return send('Achievement', recipient, { subject, text, html });
}

/**
 * The password reset link. Always sent when asked for (it is not a
 * notification, so emailNotifications doesn't apply).
 */
export async function sendPasswordResetEmail(params: {
  recipient: User;
  token: string;
  expiresInMinutes: number;
}): Promise<SendResult> {
  const { recipient, token, expiresInMinutes } = params;
  // In the hash, so the token never reaches a server log or a Referer header.
  const resetUrl = `${getSafeBaseUrl()}/#reset-password/${encodeURIComponent(token)}`;
  const subject = 'Reset your Show Your Work password';
  const expiry = `${expiresInMinutes} minutes`;

  const text = [
    `Hi ${recipient.name},`,
    '',
    'Someone asked to reset the password for your Show Your Work account.',
    `Use this link within ${expiry}. It works once:`,
    resetUrl,
    '',
    "If you didn't ask for this, ignore this email. Your password stays the same.",
  ].join('\n');

  const html = layout(`
    <h1 style="font-size: 20px; line-height: 1.3; margin: 0 0 8px 0; color: #111827;">Reset your password</h1>
    <p style="font-size: 14px; line-height: 1.6; color: #4B5563; margin: 0 0 18px 0;">
      Someone asked to reset the password for your Show Your Work account.
      Use this link within ${escapeHtml(expiry)}. It works once.
    </p>
    <div style="margin-bottom: 20px;">${button(resetUrl, 'Choose a new password')}</div>
    <p style="font-size: 12px; line-height: 1.6; color: #6B7280; margin: 0;">
      If you didn't ask for this, ignore this email. Your password stays the same.
    </p>
  `);

  return send('Password reset', recipient, { subject, text, html }, `link: ${resetUrl}`);
}
