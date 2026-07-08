const nodemailer = require('nodemailer');

const createTransporter = () => {
    return nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: parseInt(process.env.EMAIL_PORT) || 587,
        secure: process.env.EMAIL_PORT === '465',
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
        },
    });
};

/**
 * Send password reset email
 */
const sendPasswordResetEmail = async (to, resetToken) => {
    const transporter = createTransporter();
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

    const mailOptions = {
        from: process.env.EMAIL_FROM || 'AutoX AI <noreply@autoxai.com>',
        to,
        subject: 'Password Reset - AutoX AI',
        html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f8fafc; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.07); }
          .header { background: linear-gradient(135deg, #3b82f6, #8b5cf6); padding: 32px; text-align: center; }
          .header h1 { color: white; margin: 0; font-size: 24px; }
          .body { padding: 32px; }
          .btn { display: inline-block; background: #3b82f6; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 20px 0; }
          .footer { padding: 20px 32px; background: #f8fafc; color: #64748b; font-size: 13px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🤖 AutoX AI</h1>
          </div>
          <div class="body">
            <h2 style="color:#1e293b;">Reset Your Password</h2>
            <p style="color:#475569;">You requested a password reset. Click the button below to create a new password. This link expires in <strong>1 hour</strong>.</p>
            <a href="${resetUrl}" class="btn">Reset Password</a>
            <p style="color:#94a3b8;font-size:13px;">If the button doesn't work, copy this link:<br/><a href="${resetUrl}" style="color:#3b82f6;">${resetUrl}</a></p>
            <p style="color:#94a3b8;font-size:13px;">If you didn't request this, ignore this email — your account is safe.</p>
          </div>
          <div class="footer">
            © ${new Date().getFullYear()} AutoX AI. All rights reserved.
          </div>
        </div>
      </body>
      </html>
    `,
    };

    await transporter.sendMail(mailOptions);
};

/**
 * Send welcome email
 */
const sendWelcomeEmail = async (to, name) => {
    const transporter = createTransporter();

    const mailOptions = {
        from: process.env.EMAIL_FROM || 'AutoX AI <noreply@autoxai.com>',
        to,
        subject: 'Welcome to AutoX AI!',
        html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f8fafc; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; }
          .header { background: linear-gradient(135deg, #3b82f6, #8b5cf6); padding: 32px; text-align: center; }
          .header h1 { color: white; margin: 0; }
          .body { padding: 32px; }
          .btn { display: inline-block; background: #3b82f6; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header"><h1>🤖 AutoX AI</h1></div>
          <div class="body">
            <h2 style="color:#1e293b;">Welcome, ${name}! 🎉</h2>
            <p style="color:#475569;">You're all set. Connect your X account and start automating your content.</p>
            <a href="${process.env.FRONTEND_URL}/dashboard" class="btn">Go to Dashboard</a>
          </div>
        </div>
      </body>
      </html>
    `,
    };

    await transporter.sendMail(mailOptions);
};

module.exports = { sendPasswordResetEmail, sendWelcomeEmail };
