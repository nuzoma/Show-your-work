import nodemailer from 'nodemailer';
import { ReviewerAchievement, ReviewerSummary, User } from '../../src/types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSafeBaseUrl(): string {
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

export async function sendAchievementEmail(params: {
  recipient: User;
  achievement: ReviewerAchievement;
  summary: ReviewerSummary;
  projectTitle: string;
}): Promise<{ sent: boolean; mode: 'smtp' | 'preview' | 'skipped' }> {
  const { recipient, achievement, summary, projectTitle } = params;
  const to = recipient.email?.trim();
  if (!to || recipient.emailNotifications === false) {
    return { sent: false, mode: 'skipped' };
  }

  const profileUrl = `${getSafeBaseUrl()}/#profile/${encodeURIComponent(recipient.id)}`;
  const subject = `Achievement unlocked on Show Your Work: ${achievement.title}`;
  const creatorWord = summary.uniqueCreatorsHelped === 1 ? 'person' : 'people';
  const impactLine =
    summary.improvedCount > 0
      ? `${summary.uniqueCreatorsHelped} ${creatorWord} got their work closer to portfolio-ready standard because of your feedback.`
      : `${summary.uniqueCreatorsHelped} ${creatorWord} found your reviews helpful.`;

  const text = [
    `Hi ${recipient.name},`,
    '',
    `You unlocked a new reviewer achievement on Show Your Work: ${achievement.title}`,
    achievement.description,
    '',
    `Triggered by your review on "${projectTitle}".`,
    impactLine,
    `Total reputation: ${summary.totalPoints} pts across ${summary.totalMarkedCount} marked reviews.`,
    '',
    `View & share your profile: ${profileUrl}`,
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #F8F9FA; padding: 32px 16px; color: #111827;">
      <div style="max-width: 520px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 16px; padding: 28px;">
        <div style="font-size: 13px; font-weight: 700; color: #4F46E5; margin-bottom: 12px;">Show Your Work</div>
        <h1 style="font-size: 20px; line-height: 1.3; margin: 0 0 8px 0; color: #111827;">Achievement unlocked: ${escapeHtml(achievement.title)}</h1>
        <p style="font-size: 14px; line-height: 1.6; color: #4B5563; margin: 0 0 18px 0;">${escapeHtml(achievement.description)}</p>
        <div style="background: #F8F9FA; border: 1px solid #E5E7EB; border-radius: 12px; padding: 14px 16px; margin-bottom: 20px;">
          <div style="font-size: 13px; font-weight: 600; color: #111827; margin-bottom: 4px;">${escapeHtml(impactLine)}</div>
          <div style="font-size: 12px; color: #6B7280;">Triggered on “${escapeHtml(projectTitle)}” · ${summary.totalPoints} total pts</div>
        </div>
        <a href="${escapeHtml(profileUrl)}" style="display: inline-block; background: #4F46E5; color: #FFFFFF; text-decoration: none; font-size: 13px; font-weight: 600; padding: 10px 18px; border-radius: 999px;">View &amp; Share Recognition</a>
      </div>
    </div>
  `.trim();

  if (!isSmtpConfigured()) {
    console.info(
      `[Achievement Email Preview] To: ${to} | Subject: ${subject}`
    );
    return { sent: false, mode: 'preview' };
  }

  try {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST?.trim(),
      port: Number.isFinite(port) ? port : 587,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER?.trim(),
        pass: process.env.SMTP_PASS?.trim(),
      },
    });

    await transporter.sendMail({
      from: process.env.EMAIL_FROM?.trim() || process.env.SMTP_USER?.trim(),
      to,
      subject,
      text,
      html,
    });
    return { sent: true, mode: 'smtp' };
  } catch (err) {
    console.error('Failed to send achievement email:', err);
    return { sent: false, mode: 'preview' };
  }
}
