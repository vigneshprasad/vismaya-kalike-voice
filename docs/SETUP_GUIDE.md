# Vika Voice Agent - Setup Guide

This guide walks you through setting up all the external services required for the Vika Voice Agent system.

## Prerequisites

Before you begin, make sure you have:
- [ ] Access to a computer with Node.js 18+ installed
- [ ] A credit/debit card for service signups (some services require it even for free tiers)
- [ ] Basic familiarity with command-line interfaces

## Step 1: PostgreSQL Database Setup

### Option A: Local PostgreSQL (Development)

1. Install PostgreSQL:
   - **macOS**: `brew install postgresql@15`
   - **Ubuntu**: `sudo apt install postgresql-15`
   - **Windows**: Download from postgresql.org

2. Start PostgreSQL:
   ```bash
   # macOS
   brew services start postgresql@15

   # Ubuntu
   sudo systemctl start postgresql
   ```

3. Create database:
   ```bash
   # Login as postgres user
   psql postgres

   # Create database and user
   CREATE DATABASE vika_voice_agent;
   CREATE USER vika_user WITH PASSWORD 'secure_password_here';
   GRANT ALL PRIVILEGES ON DATABASE vika_voice_agent TO vika_user;
   \q
   ```

4. Update `.env`:
   ```env
   DATABASE_URL=postgresql://vika_user:secure_password_here@localhost:5432/vika_voice_agent
   ```

### Option B: Managed PostgreSQL (Production)

**Railway (Recommended for quick setup)**

1. Go to https://railway.app
2. Sign up with GitHub
3. Click "New Project" → "Provision PostgreSQL"
4. Copy the "PostgreSQL Connection URL"
5. Paste it as `DATABASE_URL` in your `.env`

**Other Options:**
- DigitalOcean Managed Databases
- AWS RDS
- Supabase (includes database)

## Step 2: Vapi Account Setup

Vapi provides the voice AI infrastructure (phone calls, speech-to-text, text-to-speech).

### Signup

1. Go to https://vapi.ai
2. Click "Sign Up" and create an account
3. Verify your email

### Get API Key

1. Navigate to Dashboard → Settings → API Keys
2. Click "Create API Key"
3. Copy the API key
4. Add to `.env`:
   ```env
   VAPI_API_KEY=vapi_xxxxxxxxxxxxxxxxxxxxxxxx
   ```

### Provision Phone Number

1. In Vapi Dashboard, go to "Phone Numbers"
2. Click "Buy Phone Number"
3. Select country: India (+91)
4. Choose a number (costs ~$1-2/month)
5. Copy the Phone Number ID
6. Add to `.env`:
   ```env
   VAPI_PHONE_NUMBER_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
   ```

### Configure Webhook

1. In Vapi Dashboard, go to Settings → Webhooks
2. Set Webhook URL to: `https://your-domain.com/api/webhooks/vapi`
   - For local development, use ngrok (see Local Testing section)
3. Copy the Webhook Secret
4. Add to `.env`:
   ```env
   VAPI_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxxxxxxxxxxxxx
   ```

### Enable Deepgram Integration

1. In Vapi Dashboard, go to Integrations
2. Find "Deepgram" and click "Connect"
3. Deepgram provides speech-to-text with Indic language support
4. No additional configuration needed (Vapi handles it)

## Step 3: AWS S3 Setup

S3 stores audio recordings of all calls.

### Create AWS Account

1. Go to https://aws.amazon.com
2. Click "Create an AWS Account"
3. Follow signup process (requires credit card)
4. Complete identity verification

### Create IAM User

1. Login to AWS Console
2. Navigate to IAM (Identity and Access Management)
3. Click "Users" → "Create User"
4. Username: `vika-voice-agent-user`
5. Select "Attach policies directly"
6. Attach policy: `AmazonS3FullAccess` (or create a custom policy for production)
7. Click "Create user"

### Generate Access Keys

1. Click on the created user
2. Go to "Security credentials" tab
3. Click "Create access key"
4. Select "Application running on AWS compute service"
5. Download the CSV file (keep it safe!)
6. Add to `.env`:
   ```env
   AWS_ACCESS_KEY_ID=AKIAXXXXXXXXXXXXXXXX
   AWS_SECRET_ACCESS_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```

### Create S3 Bucket

1. Navigate to S3 in AWS Console
2. Click "Create bucket"
3. Bucket name: `vika-voice-recordings` (must be globally unique)
4. Region: Choose closest to your users (e.g., `ap-south-1` for India)
5. **Block Public Access**: Keep all blocks enabled (secure)
6. **Encryption**: Enable "Server-side encryption with Amazon S3 managed keys (SSE-S3)"
7. Click "Create bucket"
8. Add to `.env`:
   ```env
   AWS_REGION=ap-south-1
   S3_BUCKET_NAME=vika-voice-recordings
   ```

### Configure CORS (for browser uploads if needed)

1. Go to your bucket → Permissions → CORS
2. Add this configuration:
   ```json
   [
     {
       "AllowedHeaders": ["*"],
       "AllowedMethods": ["GET", "PUT", "POST"],
       "AllowedOrigins": ["https://your-domain.com"],
       "ExposeHeaders": ["ETag"]
     }
   ]
   ```

## Step 4: OpenAI API Setup

OpenAI provides GPT-4 for conversational AI and transcript analysis.

### Create Account

1. Go to https://platform.openai.com
2. Sign up or login
3. Verify your email and phone number

### Add Payment Method

1. Navigate to Settings → Billing
2. Click "Add payment method"
3. Add a credit/debit card
4. Set up usage limits (recommended: $50/month to start)

### Generate API Key

1. Go to API Keys section
2. Click "Create new secret key"
3. Name it: "Vika Voice Agent"
4. Copy the key (you won't see it again!)
5. Add to `.env`:
   ```env
   OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```

## Step 5: Google AI Setup (Optional - for Gemini)

Google Gemini is an alternative to GPT-4 with excellent multilingual support.

### Create Account

1. Go to https://aistudio.google.com
2. Sign in with Google account
3. Accept terms of service

### Get API Key

1. Click "Get API Key"
2. Create a new API key for your project
3. Copy the key
4. Add to `.env`:
   ```env
   GOOGLE_AI_API_KEY=AIzaSyxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```

## Step 6: Local Testing Setup

### Install ngrok (for webhook testing)

1. Download ngrok from https://ngrok.com
2. Sign up for a free account
3. Install ngrok:
   ```bash
   # macOS
   brew install ngrok

   # Or download from website
   ```

4. Authenticate:
   ```bash
   ngrok authtoken YOUR_NGROK_TOKEN
   ```

5. Start tunnel:
   ```bash
   ngrok http 3000
   ```

6. Copy the HTTPS URL (e.g., `https://abc123.ngrok.io`)
7. Set this as your Vapi webhook URL: `https://abc123.ngrok.io/api/webhooks/vapi`

## Step 7: Verify Setup

### Run Setup Checks

Create a test script to verify all services:

```bash
# In project root
pnpm db:generate
pnpm db:push
pnpm db:seed
pnpm dev
```

### Test Endpoints

1. **Health check**:
   ```bash
   curl http://localhost:3000/health
   ```

2. **List facilitators**:
   ```bash
   curl http://localhost:3000/api/facilitators
   ```

3. **Initiate test call** (requires Vapi phone number):
   ```bash
   curl -X POST http://localhost:3000/api/calls/initiate \
     -H "Content-Type: application/json" \
     -d '{"facilitatorId": "facilitator-id-from-seed"}'
   ```

## Cost Breakdown

### Monthly Costs (35 facilitators, daily calls)

| Service | Cost |
|---------|------|
| Vapi Phone Number | $2/month |
| Vapi Platform | ~$250/month |
| Twilio (via Vapi) | ~$180/month |
| OpenAI API | ~$100/month |
| AWS S3 Storage | ~$2/month |
| PostgreSQL (Railway) | $5/month |
| **Total** | **~$540/month** |

### Cost Optimization Tips

1. **Reduce call frequency**: Every other day instead of daily
2. **Shorter calls**: Aim for 5 minutes instead of 10
3. **Use Gemini**: Cheaper than GPT-4 for some languages
4. **Batch processing**: Process transcripts in batches
5. **Storage lifecycle**: Auto-delete old recordings after 1 year

## Security Checklist

Before going to production:

- [ ] Enable database SSL connections
- [ ] Rotate all API keys
- [ ] Set up AWS IAM roles with minimum required permissions
- [ ] Enable S3 bucket versioning
- [ ] Configure S3 lifecycle rules
- [ ] Set up monitoring and alerts (Sentry)
- [ ] Enable rate limiting on API endpoints
- [ ] Use HTTPS for all endpoints
- [ ] Regular security audits

## Troubleshooting

### "Database connection failed"
- Check `DATABASE_URL` is correct
- Verify PostgreSQL is running
- Check firewall rules

### "Vapi call failed"
- Verify `VAPI_API_KEY` is correct
- Check phone number is active
- Ensure you have credits in Vapi account

### "S3 upload failed"
- Verify AWS credentials
- Check bucket name and region
- Ensure IAM user has S3 permissions

### "OpenAI API error"
- Check API key is valid
- Verify you have billing set up
- Check usage limits

## Next Steps

Once setup is complete:

1. Test with 1-2 facilitators first
2. Monitor call quality and costs
3. Gather feedback from facilitators
4. Iterate on conversation prompts
5. Scale gradually to all facilitators

## Support

If you encounter issues:
- Check logs: `tail -f logs/combined.log`
- Review error messages in console
- Check service status pages
- Contact support for each service

---

**Setup Complete!** 🎉

You're now ready to start capturing authentic stories from Vismaya Kalike facilitators.
