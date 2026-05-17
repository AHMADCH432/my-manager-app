import nodemailer from 'nodemailer';
import twilio from 'twilio';
import bcrypt from 'bcrypt';
import crypto from 'crypto';

let testAccountConfig: any = null;

async function getTransporter() {
  // If Resend is configured, use it (Resend uses SMTP or API, but here we'll stick to their SMTP for consistency or use a placeholder)
  if (process.env.RESEND_API_KEY) {
    return nodemailer.createTransport({
      host: 'smtp.resend.com',
      port: 465,
      secure: true,
      auth: {
        user: 'resend',
        pass: process.env.RESEND_API_KEY,
      },
    });
  }

  // If SMTP is configured, use it
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  // Otherwise use Ethereal for testing
  if (!testAccountConfig) {
    try {
      const testAccount = await nodemailer.createTestAccount();
      testAccountConfig = {
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      };
      console.log('--- ETHEREAL EMAIL CONFIGURED ---');
      console.log(`User: ${testAccount.user}`);
      console.log(`Pass: ${testAccount.pass}`);
      console.log('---------------------------------');
    } catch (err) {
      console.error('Failed to create Ethereal test account, will only log to console');
      return null;
    }
  }
  return nodemailer.createTransport(testAccountConfig);
}

// --- Twilio Client ---
let twilioClient: any = null;
try {
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    twilioClient = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
  }
} catch (err) {
  console.error('Failed to initialize Twilio client:', err);
}

/**
 * Generates a 6-digit OTP
 */
export function generateOTP(): string {
  return crypto.randomInt(100000, 999999).toString();
}

/**
 * Sends OTP via Email
 */
export async function sendEmailOTP(email: string, otp: string): Promise<{ success: boolean; error?: string }> {
  console.log(`\n================================================`);
  console.log(`[AUTH] OTP for ${email}: ${otp}`);
  console.log(`================================================\n`);
  
  const transporter = await getTransporter();
  
  if (!transporter) {
    console.log(`[SERVER ONLY] Email provider not configured. OTP: ${otp}`);
    return { success: false, error: 'Email provider not configured' };
  }

  try {
    const info = await transporter.sendMail({
      from: `"MY MANAGER" <${process.env.SMTP_USER || 'noreply@mymanager.com'}>`,
      to: email,
      subject: 'Your Login Verification Code',
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 16px;">
          <h2 style="color: #1e3a8a;">Verification Code</h2>
          <p>Your OTP code is:</p>
          <div style="background: #f1f5f9; padding: 20px; text-align: center; border-radius: 12px; margin: 20px 0;">
            <strong style="color: #1e3a8a; font-size: 32px; letter-spacing: 5px;">${otp}</strong>
          </div>
          <p style="color: #64748b; font-size: 14px;">This code will expire in 5 minutes.</p>
          <p style="color: #64748b; font-size: 14px;">If you didn't request this, please ignore this email.</p>
        </div>
      `
    });

    if (testAccountConfig && testAccountConfig.host === 'smtp.ethereal.email') {
      const previewUrl = nodemailer.getTestMessageUrl(info as any);
      console.log('📧 Ethereal Preview URL:', previewUrl);
      return { success: true };
    } else {
      console.log(`📧 Email sent successfully to ${email}`);
      return { success: true };
    }
  } catch (error: any) {
    console.error(`❌ Email delivery failed: ${error.message}`);
    console.log(`⚠️ Check your SMTP credentials. For Gmail, use an App Password.`);
    return { success: false, error: error.message };
  }
}

/**
 * Sends OTP via WhatsApp with SMS Fallback
 */
export async function sendWhatsAppOTP(phone: string, otp: string) {
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[DEV] WhatsApp OTP for ${phone}: ${otp}`);
    return;
  }

  try {
    if (!twilioClient) {
      throw new Error('Twilio client not configured');
    }
    // Attempt WhatsApp
    await twilioClient.messages.create({
      from: process.env.TWILIO_WHATSAPP_NUMBER,
      to: `whatsapp:${phone}`,
      body: `Your verification code is: ${otp}`
    });
    console.log(`WhatsApp OTP sent to ${phone}`);
  } catch (error: any) {
    console.error(`WhatsApp delivery failed for ${phone}: ${error.message}. Falling back to SMS.`);
    
    // Fallback to SMS
    await twilioClient.messages.create({
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone,
      body: `Your verification code is: ${otp}`
    });
    console.log(`SMS Fallback OTP sent to ${phone}`);
  }
}
