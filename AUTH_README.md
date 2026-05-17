# Multi-Factor Authentication System (Email + WhatsApp)

This implementation provides a secure, production-ready dual-factor verification system.

## Features
- **Email OTP**: Powered by Nodemailer.
- **WhatsApp OTP**: Powered by Twilio WhatsApp API.
- **SMS Fallback**: Automatic fallback to SMS if WhatsApp delivery fails.
- **Security**:
  - OTPs hashed using `bcrypt`.
  - Rate limiting (5 attempts / 15 mins).
  - OTP expiration (5 minutes).
  - Session-based verification (verified session valid for 10 minutes).
  - Automated cleanup of expired tokens via `node-cron`.

## Environment Variables
The following variables are required in `.env`:
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_NUMBER`, `TWILIO_PHONE_NUMBER`
- `JWT_SECRET`

## Database Schema (PostgreSQL/SQLite)
The application uses SQLite in its current environment, but the schema is designed for production SQL databases.

```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username TEXT,
  email TEXT UNIQUE NOT NULL,
  phone_number TEXT,
  password TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE email_verifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  is_verified BOOLEAN DEFAULT FALSE,
  attempt_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE whatsapp_verifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  is_verified BOOLEAN DEFAULT FALSE,
  attempt_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE verification_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  email_verified BOOLEAN DEFAULT FALSE,
  whatsapp_verified BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMP
);
```

## API Testing (cURL Examples)

### 1. Send Email OTP
```bash
curl -X POST http://localhost:3000/api/auth/send-email-otp \
     -H "Content-Type: application/json" \
     -d '{"email": "user@example.com"}'
```

### 2. Verify Email OTP
```bash
curl -X POST http://localhost:3000/api/auth/verify-email-otp \
     -H "Content-Type: application/json" \
     -d '{"email": "user@example.com", "otp": "123456"}'
```

### 3. Send WhatsApp OTP
```bash
curl -X POST http://localhost:3000/api/auth/send-whatsapp-otp \
     -H "Content-Type: application/json" \
     -d '{"email": "user@example.com", "phoneNumber": "+1234567890"}'
```

### 4. Verify WhatsApp OTP
```bash
curl -X POST http://localhost:3000/api/auth/verify-whatsapp-otp \
     -H "Content-Type: application/json" \
     -d '{"phoneNumber": "+1234567890", "otp": "654321"}'
```

### 5. Final Login
```bash
curl -X POST http://localhost:3000/api/auth/dual-login \
     -H "Content-Type: application/json" \
     -d '{"email": "user@example.com"}'
```
