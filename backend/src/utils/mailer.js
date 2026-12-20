const nodemailer = require('nodemailer');

let transporter;

function getTransporter() {
  if (transporter) return transporter;

  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error(
      'Email is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM in backend/.env.'
    );
  }

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
}

async function sendResetCodeEmail(toEmail, code) {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  await getTransporter().sendMail({
    from: `JobPortal <${from}>`,
    to: toEmail,
    subject: 'Your JobPortal password reset code',
    text: `Your JobPortal verification code is ${code}. It expires in 10 minutes. If you didn't request this, you can ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:420px;margin:0 auto;padding:24px;">
        <h2 style="margin:0 0 12px;">Reset your JobPortal password</h2>
        <p style="color:#444;">Use the code below to verify it's you. This code expires in <strong>10 minutes</strong>.</p>
        <div style="font-size:32px;font-weight:bold;letter-spacing:6px;background:#f4f4f4;padding:16px 20px;border-radius:10px;text-align:center;margin:20px 0;">
          ${code}
        </div>
        <p style="color:#888;font-size:13px;">If you didn't request a password reset, you can safely ignore this email.</p>
      </div>
    `,
  });
}

const STATUS_COPY = {
  screened: { subject: 'Your application is being reviewed', headline: 'Your application has been screened', body: 'Your application passed our initial automated screening and is now under review by our recruitment team.' },
  shortlisted: { subject: "You've been shortlisted!", headline: "Good news — you're shortlisted", body: 'Congratulations! You have been shortlisted for this role. Our team will reach out with next steps, which may include an interview.' },
  interviewed: { subject: 'Interview completed', headline: 'Thanks for interviewing with us', body: 'Thank you for taking the time to interview. Our panel is finalizing evaluations and will update you soon.' },
  hired: { subject: "You're hired! \u{1F389}", headline: 'Congratulations, you got the job!', body: 'We are excited to offer you this position. Our HR team will follow up shortly with onboarding details.' },
  rejected: { subject: 'Update on your application', headline: 'Thank you for applying', body: 'After careful consideration, we have decided to move forward with other candidates for this role. We appreciate the time you invested and encourage you to apply for future openings.' },
  applied: { subject: 'Application received', headline: 'We received your application', body: 'Thanks for applying! We will notify you as your application moves through our screening and review process.' },
};

/**
 * Best-effort status-change notification. Callers should not let a mail
 * failure block the underlying status update — see applications.js, which
 * wraps calls to this in try/catch and only logs on error.
 */
async function sendStatusUpdateEmail(toEmail, applicantName, jobTitle, status) {
  const copy = STATUS_COPY[status] || STATUS_COPY.applied;
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  await getTransporter().sendMail({
    from: `JobPortal <${from}>`,
    to: toEmail,
    subject: `${copy.subject} — ${jobTitle}`,
    text: `Hi ${applicantName},\n\n${copy.headline} for "${jobTitle}".\n\n${copy.body}\n\n— JobPortal Recruitment Team`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;">
        <h2 style="margin:0 0 4px;">${copy.headline}</h2>
        <p style="color:#888;margin:0 0 16px;font-size:13px;">${jobTitle}</p>
        <p style="color:#444;line-height:1.5;">Hi ${applicantName},</p>
        <p style="color:#444;line-height:1.5;">${copy.body}</p>
        <p style="color:#888;font-size:13px;margin-top:24px;">— JobPortal Recruitment Team</p>
      </div>
    `,
  });
}

async function sendInterviewInviteEmail(toEmail, applicantName, jobTitle, interviewDateTime, notes) {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  const when = new Date(interviewDateTime).toLocaleString('en-PH', { dateStyle: 'full', timeStyle: 'short' });

  await getTransporter().sendMail({
    from: `JobPortal <${from}>`,
    to: toEmail,
    subject: `Interview scheduled — ${jobTitle}`,
    text: `Hi ${applicantName},\n\nYou're invited to interview for "${jobTitle}" on ${when}.\n${notes ? `Notes: ${notes}\n` : ''}\nPlease reply to this email if you need to reschedule.\n\n— JobPortal Recruitment Team`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;">
        <h2 style="margin:0 0 12px;">Interview scheduled</h2>
        <p style="color:#444;line-height:1.5;">Hi ${applicantName},</p>
        <p style="color:#444;line-height:1.5;">You're invited to interview for <strong>${jobTitle}</strong>.</p>
        <div style="font-size:18px;font-weight:bold;background:#f4f4f4;padding:14px 18px;border-radius:10px;margin:16px 0;">
          ${when}
        </div>
        ${notes ? `<p style="color:#666;font-size:14px;">Notes: ${notes}</p>` : ''}
        <p style="color:#888;font-size:13px;margin-top:24px;">Please reply to this email if you need to reschedule.<br/>— JobPortal Recruitment Team</p>
      </div>
    `,
  });
}

module.exports = { sendResetCodeEmail, sendStatusUpdateEmail, sendInterviewInviteEmail };