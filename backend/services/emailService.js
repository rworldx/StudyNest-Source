const nodemailer = require('nodemailer');

class EmailService {
    constructor() {
        this.transporter = null;
        this.initialized = false;
    }

    async initialize() {
        if (this.initialized && this.transporter) return true;

        try {
            const host = process.env.EMAIL_HOST || 'smtp.gmail.com';
            const port = parseInt(process.env.EMAIL_PORT) || 465;
            const secure = process.env.EMAIL_SECURE === 'true' || (port === 465 && process.env.EMAIL_SECURE !== 'false');
            const user = process.env.EMAIL_USER || 'studynest.noreply@gmail.com';
            const pass = process.env.EMAIL_PASS ? `${process.env.EMAIL_PASS.substring(0, 4)}***` : 'MISSING';

            console.log(`📧 Initializing SMTP: ${host}:${port} (secure: ${secure}, user: ${user}, pass: ${pass})`);

            this.transporter = nodemailer.createTransport({
                host,
                port,
                secure,
                auth: {
                    user: process.env.EMAIL_USER || 'studynest.noreply@gmail.com',
                    pass: process.env.EMAIL_PASS
                },
                connectionTimeout: 10000,
                greetingTimeout: 10000,
                socketTimeout: 15000,
                dnsTimeout: 5000,
                pool: true,
                maxConnections: 3,
                maxMessages: 50,
                tls: {
                    rejectUnauthorized: false
                }
            });

            const _verifyResult = await Promise.race([
                this.transporter.verify(),
                new Promise((_, reject) => setTimeout(() => reject(new Error('SMTP Verification Timeout')), 8000))
            ]);

            console.log('✅ SMTP connection verified successfully');
            this.initialized = true;
            return true;
        } catch (error) {
            console.error('❌ Email service initialization failed:', error.message);
            if (error.stack) console.error(error.stack);
            this.initialized = false;
            this.transporter = null;
            return false;
        }
    }

    async sendOTP(email, otp, type = 'general') {
        const _initResult = await this.initialize();
        if (this.initialized) {
            console.log(`📧 Attempting to send ${type} OTP to ${email}...`);
        }

        const subjects = {
            'forgot-password': 'Reset Your StudyNest Password',
            'email-verification': 'Verify Your StudyNest Email Address',
            'phone-verification': 'Verify Your StudyNest Phone Number',
            'email-change': 'Confirm Your New Email Address',
            'phone-change': 'Confirm Your New Phone Number',
            'general': 'StudyNest Verification Code'
        };

        const templates = {
            'forgot-password': this.getForgotPasswordTemplate(otp),
            'email-verification': this.getEmailVerificationTemplate(otp),
            'phone-verification': this.getPhoneVerificationTemplate(otp),
            'email-change': this.getEmailChangeTemplate(otp),
            'phone-change': this.getPhoneChangeTemplate(otp),
            'general': this.getGeneralOTPTemplate(otp)
        };

        const subject = subjects[type] || subjects['general'];
        const htmlContent = templates[type] || templates['general'];

        if (!this.initialized || !this.transporter) {
            console.error(`📧 [ERROR] Cannot send email. Service not initialized.`);
            return false;
        }

        try {
            const mailOptions = {
                from: process.env.EMAIL_FROM || '"StudyNest" <studynest.noreply@gmail.com>',
                to: email,
                subject: subject,
                html: htmlContent,
                text: `Your StudyNest verification code is: ${otp}. This code will expire in 10 minutes.`
            };

            const info = await this.transporter.sendMail(mailOptions);
            console.log(`📧 Email sent successfully to ${email}: ${info.messageId}`);
            return true;
        } catch (error) {
            console.error(`❌ Failed to send email to ${email}:`, error.message);
            if (error.code === 'EAUTH') {
                console.error('📧 Authentication Error: Check EMAIL_USER and EMAIL_PASS (App Password)');
            } else if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
                console.error(`📧 Connection Error: Port ${process.env.EMAIL_PORT} might be blocked.`);
            }
            if (error.stack) console.error(error.stack);

            // Fallback to console logging so development/debug can at least see the code
            console.log(`📧 [DEBUG-FALLBACK] OTP for ${email}: ${otp}`);
            return false;
        }
    }

    getCommonStyle() {
        return `
            @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700&display=swap');
            body { 
                font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; 
                line-height: 1.6; 
                color: #2D241E; 
                max-width: 600px; 
                margin: 0 auto; 
                padding: 0;
                background-color: #FDFBF9;
            }
            .container {
                background-color: #ffffff;
                margin: 20px auto;
                border-radius: 24px;
                overflow: hidden;
                box-shadow: 0 10px 30px rgba(139, 94, 60, 0.08);
                border: 1px solid #F3EBE3;
            }
            .header { 
                background: linear-gradient(135deg, #8B5E3C, #A67C52); 
                color: white; 
                padding: 48px 40px; 
                text-align: center; 
            }
            .logo {
                font-size: 32px;
                font-weight: 700;
                margin-bottom: 8px;
                display: block;
                letter-spacing: -0.02em;
            }
            .subtitle {
                font-size: 16px;
                opacity: 0.9;
                font-weight: 400;
            }
            .content { 
                padding: 48px 40px; 
            }
            h2 {
                color: #2D241E;
                font-size: 24px;
                font-weight: 700;
                margin-top: 0;
                margin-bottom: 16px;
                letter-spacing: -0.01em;
            }
            p {
                margin-bottom: 24px;
                font-size: 16px;
                color: #5D4D42;
            }
            .otp-container {
                background: #FDFBF9;
                border: 2px dashed #E8DED3;
                border-radius: 16px;
                padding: 32px;
                text-align: center;
                margin: 32px 0;
            }
            .otp-label {
                font-size: 12px;
                text-transform: uppercase;
                letter-spacing: 0.1em;
                color: #8B5E3C;
                font-weight: 600;
                margin-bottom: 12px;
            }
            .otp-code { 
                font-size: 42px; 
                font-weight: 700; 
                color: #8B5E3C; 
                letter-spacing: 8px;
                margin: 0;
                font-feature-settings: "tnum";
            }
            .warning { 
                background-color: #FFF9F5;
                border-left: 4px solid #F59E0B;
                padding: 16px;
                margin-top: 32px;
                font-size: 14px;
                color: #92400E;
                border-radius: 8px;
            }
            .footer { 
                text-align: center; 
                padding: 32px 40px;
                background-color: #FDFBF9;
                color: #A6978A; 
                font-size: 13px; 
            }
            .footer p {
                margin: 4px 0;
                color: inherit;
                font-size: inherit;
            }
            @media (max-width: 600px) {
                .container { margin: 0; border-radius: 0; border: none; }
                .header, .content { padding: 32px 24px; }
            }
        `;
    }

    getForgotPasswordTemplate(otp) {
        return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>${this.getCommonStyle()}</style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <span class="logo">StudyNest</span>
                <span class="subtitle">Secure Education Platform</span>
            </div>
            <div class="content">
                <h2>Reset Password Request</h2>
                <p>Hello,</p>
                <p>We received a request to reset your StudyNest password. Use the verification code below to complete the process. If you didn't request this, you can safely ignore this email.</p>
                
                <div class="otp-container">
                    <div class="otp-label">Verification Code</div>
                    <div class="otp-code">${otp}</div>
                </div>
                
                <p><strong>Expiry:</strong> This code will expire in 10 minutes for your security.</p>
                
                <div class="warning">
                    <strong>Security Tip:</strong> Never share this code with anyone. StudyNest staff will never ask for your verification code.
                </div>
            </div>
            <div class="footer">
                <p>© 2026 StudyNest. All rights reserved.</p>
                <p>Automated message. Please do not reply.</p>
            </div>
        </div>
    </body>
    </html>
    `;
    }

    getEmailVerificationTemplate(otp) {
        return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>${this.getCommonStyle()}</style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <span class="logo">StudyNest</span>
                <span class="subtitle">Your Academic Journey Starts Here</span>
            </div>
            <div class="content">
                <h2>Verify Your Email</h2>
                <p>Welcome to StudyNest! We're excited to have you join our community of learners.</p>
                <p>Please enter the following code in the application to verify your email address and activate your account:</p>
                
                <div class="otp-container">
                    <div class="otp-label">Verification Code</div>
                    <div class="otp-code">${otp}</div>
                </div>
                
                <p>Once verified, you'll be able to find study partners, collaborate on notes, and join live study sessions.</p>
            </div>
            <div class="footer">
                <p>© 2026 StudyNest. All rights reserved.</p>
                <p>Automated message. Please do not reply.</p>
            </div>
        </div>
    </body>
    </html>
    `;
    }

    getPhoneVerificationTemplate(otp) {
        return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>${this.getCommonStyle()}</style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <span class="logo">StudyNest</span>
                <span class="subtitle">Phone Verification</span>
            </div>
            <div class="content">
                <h2>Verify Phone Number</h2>
                <p>To ensure your account's security, please verify your phone number by entering the code below:</p>
                
                <div class="otp-container">
                    <div class="otp-label">Verification Code</div>
                    <div class="otp-code">${otp}</div>
                </div>
                
                <p><strong>Why verify?</strong> A verified phone number allows for faster account recovery and important security alerts.</p>
            </div>
            <div class="footer">
                <p>© 2026 StudyNest. All rights reserved.</p>
                <p>Automated message. Please do not reply.</p>
            </div>
        </div>
    </body>
    </html>
    `;
    }

    getEmailChangeTemplate(otp) {
        return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>${this.getCommonStyle()}</style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <span class="logo">StudyNest</span>
                <span class="subtitle">Email Security</span>
            </div>
            <div class="content">
                <h2>Confirm Email Change</h2>
                <p>You have requested to change the email address associated with your StudyNest account.</p>
                <p>Enter this code to confirm and finalize the change:</p>
                
                <div class="otp-container">
                    <div class="otp-label">Verification Code</div>
                    <div class="otp-code">${otp}</div>
                </div>
                
                <div class="warning">
                    <strong>Notice:</strong> If you did not initiate this change, please secure your account and contact support immediately.
                </div>
            </div>
            <div class="footer">
                <p>© 2026 StudyNest. All rights reserved.</p>
                <p>Automated message. Please do not reply.</p>
            </div>
        </div>
    </body>
    </html>
    `;
    }

    getPhoneChangeTemplate(otp) {
        return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>${this.getCommonStyle()}</style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <span class="logo">StudyNest</span>
                <span class="subtitle">Phone Security</span>
            </div>
            <div class="content">
                <h2>Confirm Phone Change</h2>
                <p>You have requested to change your phone number on StudyNest.</p>
                <p>Enter the following code to verify your new phone number:</p>
                
                <div class="otp-container">
                    <div class="otp-label">Verification Code</div>
                    <div class="otp-code">${otp}</div>
                </div>
            </div>
            <div class="footer">
                <p>© 2026 StudyNest. All rights reserved.</p>
                <p>Automated message. Please do not reply.</p>
            </div>
        </div>
    </body>
    </html>
    `;
    }

    getGeneralOTPTemplate(otp) {
        return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>${this.getCommonStyle()}</style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <span class="logo">StudyNest</span>
                <span class="subtitle">Identity Verification</span>
            </div>
            <div class="content">
                <h2>Verification Code</h2>
                <p>Your StudyNest verification code is ready.</p>
                
                <div class="otp-container">
                    <div class="otp-label">Verification Code</div>
                    <div class="otp-code">${otp}</div>
                </div>
                
                <p>Please enter this code in the application to continue. The code will expire in 10 minutes.</p>
            </div>
            <div class="footer">
                <p>© 2026 StudyNest. All rights reserved.</p>
                <p>Automated message. Please do not reply.</p>
            </div>
        </div>
    </body>
    </html>
    `;
    }

    getSecurityAlertTemplate(data) {
        // Build timezone-aware timestamp
        const timeOptions = {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            timeZoneName: 'short'
        };
        const formattedTime = new Date().toLocaleString('en-US', timeOptions);

        return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
            ${this.getCommonStyle()}
            .alert-box {
                background-color: #fef2f2;
                border: 1px solid #fee2e2;
                border-radius: 12px;
                padding: 24px;
                margin: 24px 0;
            }
            .info-grid {
                display: grid;
                grid-template-columns: 85px 1fr;
                gap: 12px;
                font-size: 15px;
            }
            .label { font-weight: 600; color: #92400e; }
            .value { color: #374151; }
            .location-hint {
                font-size: 13px;
                color: #6b7280;
                margin-top: 4px;
                display: block;
            }
            .btn-secure {
                display: inline-block;
                background-color: #dc2626;
                color: #ffffff !important;
                padding: 14px 28px;
                border-radius: 8px;
                text-decoration: none;
                font-weight: 600;
                margin-top: 24px;
                transition: background-color 0.2s;
            }
            h2 { color: #dc2626 !important; }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header" style="background: linear-gradient(135deg, #1f2937, #111827);">
                <span class="logo">StudyNest</span>
                <span class="subtitle" style="color: #ef4444;">Security Alert</span>
            </div>
            <div class="content">
                <h2>New sign-in detected</h2>
                <p>Hello <strong>${data.username}</strong>,</p>
                <p>A new device just signed in to your StudyNest account. Please review the details below:</p>
                
                <div class="alert-box">
                    <div class="info-grid">
                        <div class="label">Device</div><div class="value">${data.device}</div>
                        <div class="label">Location</div>
                        <div class="value">
                            ${data.location}
                            <span class="location-hint">This location is approximate based on the IP address.</span>
                        </div>
                        <div class="label">Time</div><div class="value">${formattedTime}</div>
                        <div class="label">IP Address</div><div class="value">${data.ip}</div>
                    </div>
                </div>
                
                <p><strong>Was this you?</strong><br>
                If yes, you can safely ignore this email. No further action is required.</p>
                
                <p><strong>If this wasn't you:</strong><br>
                Your account might be compromised. We recommend that you secure your account and change your password immediately.</p>
                
                <div style="text-align: center;">
                    <a href="https://studynest.app/settings/security" class="btn-secure">Secure Your Account</a>
                </div>
            </div>
            <div class="footer">
                <p>© 2026 StudyNest. All rights reserved.</p>
                <p>To help protect your account, we send security alerts whenever we detect a login from a browser or device you haven't used before.</p>
            </div>
        </div>
    </body>
    </html>
    `;
    }
}

// Create a singleton instance
const emailService = new EmailService();

module.exports = emailService;
