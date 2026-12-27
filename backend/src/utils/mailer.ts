import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const sendOTPEmail = async (email: string, otpCode: string, fullName: string): Promise<boolean> => {
    const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    
    // Use the authenticated SMTP_USER (e.g. Gmail) as the sender address so SPF/DKIM passes and emails land in Primary Inbox
    const senderEmail = (process.env.SMTP_FROM && process.env.SMTP_FROM.includes('@') && !process.env.SMTP_FROM.includes('mentorlog.com'))
        ? process.env.SMTP_FROM
        : smtpUser || 'no-reply@mentorlog.com';
    const fromHeader = `"MentorLog Security" <${senderEmail}>`;

    // Always log OTP to server console for quick dev testing
    console.log(`\n==================================================`);
    console.log(`🔐 [MENTORLOG OTP VERIFICATION]`);
    console.log(`Recipient : ${fullName} (${email})`);
    console.log(`OTP Code  : >>> ${otpCode} <<<`);
    console.log(`Expires In: 10 Minutes`);
    console.log(`==================================================\n`);

    if (!smtpUser || !smtpPass) {
        if (process.env.NODE_ENV === 'production') {
            console.error(`❌ [Mailer] SMTP_USER or SMTP_PASS is missing in production environment. Cannot deliver OTP to ${email}.`);
            return false;
        }
        console.log(`ℹ️ [Mailer] SMTP_USER or SMTP_PASS not defined in .env. Falling back to console OTP logging (dev mode).`);
        return true;
    }

    try {
        const transporter = nodemailer.createTransport({
            host: smtpHost,
            port: smtpPort,
            secure: smtpPort === 465, // true for 465, false for other ports
            auth: {
                user: smtpUser,
                pass: smtpPass
            }
        });

        const htmlContent = `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #020617; color: #f8fafc; padding: 40px 20px; text-align: center;">
                <div style="max-width: 500px; margin: 0 auto; background-color: #0f172a; border: 1px solid #1e293b; border-radius: 20px; padding: 32px; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);">
                    <div style="display: inline-block; padding: 16px; background-color: rgba(16, 185, 129, 0.1); border-radius: 50%; margin-bottom: 20px;">
                        <span style="font-size: 32px;">🛡️</span>
                    </div>
                    <h2 style="color: #ffffff; font-size: 24px; font-weight: 800; margin-bottom: 8px;">Verify Your Email</h2>
                    <p style="color: #94a3b8; font-size: 14px; margin-bottom: 24px;">
                        Hello <strong style="color: #ffffff;">${fullName}</strong>,<br/>
                        Use the 6-digit verification code below to complete your MentorLog intern registration.
                    </p>
                    <div style="background-color: #020617; border: 2px border #10b981; border-radius: 14px; padding: 20px; margin-bottom: 24px; letter-spacing: 12px; font-size: 36px; font-weight: 900; color: #10b981;">
                        ${otpCode}
                    </div>
                    <p style="color: #64748b; font-size: 12px; margin-bottom: 0;">
                        This code will expire in <strong>10 minutes</strong>. If you did not request this code, please ignore this email.
                    </p>
                    <hr style="border: 0; border-top: 1px solid #1e293b; margin: 24px 0;" />
                    <p style="color: #475569; font-size: 11px;">
                        © ${new Date().getFullYear()} MentorLog Internship Management Platform. All rights reserved.
                    </p>
                </div>
            </div>
        `;

        await transporter.sendMail({
            from: fromHeader,
            to: email,
            subject: `${otpCode} is your MentorLog Email Verification Code`,
            html: htmlContent
        });

        console.log(`✅ [Mailer] Verification email sent successfully to ${email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Mailer Error] Failed to send email via SMTP:`, error);
        return false;
    }
};

interface NotificationEmailOptions {
    to: string;
    recipientName?: string;
    subject: string;
    heading: string;
    bodyHtml: string;
    ctaLabel?: string;
    ctaUrl?: string;
}

/**
 * Reusable transactional email sender for MentorLog automated notifications
 * (clock-in nudges, leave approvals, OJT 100% completion, and company supervisor magic links).
 */
export const sendNotificationEmail = async (opts: NotificationEmailOptions): Promise<boolean> => {
    if (!opts.to || !opts.to.includes('@')) return false;

    const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;

    const senderEmail = (process.env.SMTP_FROM && process.env.SMTP_FROM.includes('@') && !process.env.SMTP_FROM.includes('mentorlog.com'))
        ? process.env.SMTP_FROM
        : smtpUser || 'no-reply@mentorlog.com';
    const fromHeader = `"MentorLog OJT Portal" <${senderEmail}>`;

    if (!smtpUser || !smtpPass) {
        console.log(`📧 [Mailer Dev Preview] To: ${opts.to} | Subject: ${opts.subject}${opts.ctaUrl ? ` | Link: ${opts.ctaUrl}` : ''}`);
        return true;
    }

    try {
        const transporter = nodemailer.createTransport({
            host: smtpHost,
            port: smtpPort,
            secure: smtpPort === 465,
            auth: { user: smtpUser, pass: smtpPass }
        });

        const ctaBlock = opts.ctaLabel && opts.ctaUrl
            ? `<div style="margin: 26px 0 8px;">
                <a href="${opts.ctaUrl}" style="display: inline-block; background-color: #0F766E; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px;">
                    ${opts.ctaLabel}
                </a>
               </div>
               <p style="font-size: 11px; color: #64748b; word-break: break-all; margin-top: 10px;">Or open link directly: ${opts.ctaUrl}</p>`
            : '';

        const htmlContent = `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #f6f8fb; padding: 32px 16px;">
                <div style="max-width: 540px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
                    <div style="background-color: #0F766E; padding: 20px 28px; color: #ffffff;">
                        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.85; font-weight: 700;">MentorLog OJT Management</div>
                        <h2 style="margin: 6px 0 0; font-size: 20px; font-weight: 800;">${opts.heading}</h2>
                    </div>
                    <div style="padding: 26px 28px; color: #1e293b; font-size: 14px; line-height: 1.6;">
                        ${opts.recipientName ? `<p style="margin-top: 0;">Hello <strong>${opts.recipientName}</strong>,</p>` : ''}
                        ${opts.bodyHtml}
                        ${ctaBlock}
                        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0 14px;" />
                        <p style="font-size: 11px; color: #94a3b8; margin: 0;">
                            Sent automatically by MentorLog Internship Management Platform.
                        </p>
                    </div>
                </div>
            </div>
        `;

        await transporter.sendMail({
            from: fromHeader,
            to: opts.to,
            subject: opts.subject,
            html: htmlContent
        });
        return true;
    } catch (error) {
        console.error('❌ [Mailer Notification Error]:', error);
        return false;
    }
};
