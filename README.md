# Vika Voice Agent

An outbound voice agent system for daily reflections with Vismaya Kalike facilitators. The system uses AI-powered voice calls to capture authentic stories and insights from learning center facilitators, prioritizing natural storytelling over structured reporting.

## Features

- 🗣️ **Multi-language Support**: Kannada, Hindi, Tamil, and English
- 🤖 **Multiple LLM Options**: GPT-4 and Gemini for conversational AI
- 📞 **Automated Daily Calls**: Scheduled calls at facilitator's preferred times
- 🎙️ **Audio Recording**: Full conversation recordings stored in AWS S3
- 📝 **AI Transcription**: Automatic transcription with Deepgram
- 🧠 **Insight Extraction**: AI-powered analysis of themes, emotions, and stories
- 🔒 **Privacy-First**: Automatic anonymization of children's names
- 📊 **Data Export**: Easy export of reflections for research analysis

## Architecture

```
Voice Infrastructure:    Vapi + Twilio (phone calls)
                         Deepgram (speech-to-text)
                         Azure/Google TTS (text-to-speech)

Backend:                 Node.js + TypeScript + Express
                         PostgreSQL (metadata & summaries)
                         AWS S3 (audio recordings)

AI Services:             OpenAI GPT-4 / Google Gemini
                         Native multilingual support
```

## Prerequisites

- Node.js 18+ with pnpm
- PostgreSQL 15+
- Vapi account with API key
- AWS account with S3 bucket
- OpenAI API key (for GPT-4)
- Google AI API key (for Gemini, optional)

## Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd vika_voice_agent
pnpm install
```

### 2. Environment Setup

Create a `.env` file based on `.env.example`:

```bash
cp .env.example .env
```

Fill in the required environment variables:

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/vika_voice_agent

# Vapi (get from https://dashboard.vapi.ai)
VAPI_API_KEY=your_vapi_api_key
VAPI_PHONE_NUMBER_ID=your_vapi_phone_number_id

# OpenAI (for GPT-4)
OPENAI_API_KEY=your_openai_api_key

# AWS S3
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
S3_BUCKET_NAME=vika-voice-recordings

# Optional: Google AI (for Gemini)
GOOGLE_AI_API_KEY=your_google_ai_api_key
```

### 3. Database Setup

```bash
# Generate Prisma client
pnpm db:generate

# Push schema to database
pnpm db:push

# Seed with test data
pnpm db:seed
```

### 4. Start Development Server

```bash
pnpm dev
```

The server will start at `http://localhost:3000`

## Available Scripts

```bash
pnpm dev           # Start development server with hot reload
pnpm build         # Build for production
pnpm start         # Start production server
pnpm db:generate   # Generate Prisma client
pnpm db:push       # Push schema to database
pnpm db:migrate    # Create and run migrations
pnpm db:seed       # Seed database with test data
pnpm db:studio     # Open Prisma Studio (database GUI)
pnpm lint          # Run ESLint
pnpm type-check    # Run TypeScript type checking
```

## API Endpoints

### Health Check
- `GET /health` - Server health status

### Facilitators
- `GET /api/facilitators` - List all facilitators
- `GET /api/facilitators/:id` - Get facilitator details
- `POST /api/facilitators` - Create new facilitator
- `PATCH /api/facilitators/:id` - Update facilitator
- `DELETE /api/facilitators/:id` - Deactivate facilitator
- `GET /api/facilitators/:id/calls` - Get facilitator's calls
- `GET /api/facilitators/:id/reflections` - Get facilitator's reflections

### Calls
- `GET /api/calls` - List all calls
- `GET /api/calls/:id` - Get call details
- `POST /api/calls/initiate` - Manually initiate a call
- `GET /api/calls/:id/audio` - Get audio recording URL
- `GET /api/calls/:id/transcript` - Get call transcript
- `GET /api/calls/stats/summary` - Get call statistics

### Reflections
- `GET /api/reflections` - List all reflections
- `GET /api/reflections/:id` - Get reflection details
- `GET /api/reflections/:id/audio` - Get reflection audio URL
- `GET /api/reflections/themes/summary` - Get theme distribution
- `GET /api/reflections/export` - Export reflections as JSON

### Webhooks
- `POST /api/webhooks/vapi` - Vapi webhook endpoint

## Usage Examples

### Create a New Facilitator

```bash
curl -X POST http://localhost:3000/api/facilitators \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Priya Kumar",
    "phoneNumber": "+919876543210",
    "primaryLanguage": "kannada",
    "preferredLLM": "gpt-4",
    "preferredCallTime": "19:00",
    "centerLocation": "Hosapete, Karnataka",
    "consentGiven": true
  }'
```

### Manually Initiate a Call

```bash
curl -X POST http://localhost:3000/api/calls/initiate \
  -H "Content-Type: application/json" \
  -d '{
    "facilitatorId": "facilitator-uuid-here"
  }'
```

### Get Call Statistics

```bash
curl http://localhost:3000/api/calls/stats/summary?startDate=2024-01-01
```

### Export Reflections

```bash
curl http://localhost:3000/api/reflections/export > reflections.json
```

## Configuration

### Language & LLM Combinations

The system supports 8 different configurations:

| Language | LLM Provider | Voice Provider | Transcriber |
|----------|--------------|----------------|-------------|
| Kannada  | GPT-4        | Azure TTS      | Deepgram    |
| Kannada  | Gemini       | Google TTS     | Deepgram    |
| Hindi    | GPT-4        | Azure TTS      | Deepgram    |
| Hindi    | Gemini       | Google TTS     | Deepgram    |
| Tamil    | GPT-4        | Azure TTS      | Deepgram    |
| Tamil    | Gemini       | Google TTS     | Deepgram    |
| English  | GPT-4        | Azure TTS      | Deepgram    |
| English  | Gemini       | Google TTS     | Deepgram    |

### Scheduler

The daily call scheduler runs every hour and checks for facilitators whose `preferredCallTime` matches the current hour. Calls are only initiated if:
- Facilitator is active (`isActive = true`)
- Facilitator has given consent (`consentGiven = true`)
- Facilitator hasn't been called today

To disable the scheduler:
```env
SCHEDULER_ENABLED=false
```

## Database Schema

### Facilitator
- Personal info (name, phone, location)
- Language and LLM preferences
- Call scheduling preferences
- Consent status

### Call
- Vapi call metadata
- Status, duration, cost tracking
- Links to audio and transcripts

### Reflection
- Full transcript
- AI-extracted insights (summary, themes, tone)
- Anonymized child references
- Structured metadata

## Development

### Project Structure

```
vika_voice_agent/
├── src/
│   ├── config/          # Configuration modules
│   │   ├── assistants.ts    # Multi-language assistant configs
│   │   ├── database.ts      # Prisma client setup
│   │   └── vapi.ts          # Vapi client
│   ├── routes/          # API route handlers
│   │   ├── facilitators.ts
│   │   ├── calls.ts
│   │   └── reflections.ts
│   ├── services/        # Business logic services
│   │   ├── ai-processor.ts  # Transcript analysis
│   │   ├── scheduler.ts     # Daily call scheduler
│   │   └── storage.ts       # S3 audio storage
│   ├── webhooks/        # Webhook handlers
│   │   └── vapi.handler.ts
│   ├── utils/           # Utility functions
│   │   ├── errors.ts
│   │   ├── logger.ts
│   │   └── validation.ts
│   └── server.ts        # Express server entry point
├── prisma/
│   ├── schema.prisma    # Database schema
│   └── seed.ts          # Test data
├── docs/                # Documentation
└── package.json
```

### Adding a New Language

1. Add voice configuration in `src/config/assistants.ts`
2. Update `LanguageSchema` in `src/utils/validation.ts`
3. Ensure Deepgram supports the language for transcription

## Deployment

### Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Configure production database URL
- [ ] Set up AWS S3 bucket with encryption
- [ ] Configure Vapi webhook URL (use ngrok for local testing)
- [ ] Set secure `JWT_SECRET`
- [ ] Enable scheduler (`SCHEDULER_ENABLED=true`)
- [ ] Set up monitoring (Sentry DSN)
- [ ] Configure log rotation
- [ ] Set up SSL/TLS for HTTPS

### Recommended Hosting

- **Backend**: Railway, Render, or DigitalOcean App Platform
- **Database**: Managed PostgreSQL (AWS RDS, DigitalOcean)
- **Storage**: AWS S3 with lifecycle policies

## Cost Estimates

### Per Call (5-7 minutes)
- Speech-to-Text: ~$0.03
- LLM conversation: ~$0.10-0.15
- Text-to-Speech: ~$0.02
- Phone call: ~$0.18
- Vapi platform: ~$0.25
- **Total**: ~$0.60-0.65 per call

### Monthly (35 facilitators)
- Daily calls for 30 days = 1,050 calls/month
- Call costs: ~$682
- Storage (audio): ~$2.30
- Hosting: ~$20-50
- **Total**: ~$750-800/month

## Privacy & Ethics

### Data Protection
- Audio files encrypted at rest (S3 AES256)
- Automatic anonymization of children's names
- Secure database with SSL connections
- Access logging and audit trails

### Consent Management
- Explicit opt-in required before first call
- Facilitators can opt-out anytime
- Clear data usage explanation
- Right to data deletion (30-day grace period)

### Research Ethics
- IRB approval recommended for academic use
- Transparent methodology
- Community benefit (findings shared with facilitators)
- Cultural sensitivity in conversation design

## Troubleshooting

### Common Issues

**Database connection error**
```bash
# Check PostgreSQL is running
pg_isready

# Verify DATABASE_URL in .env
echo $DATABASE_URL
```

**Calls not being scheduled**
```bash
# Check scheduler is enabled
echo $SCHEDULER_ENABLED  # should be 'true'

# Check facilitator call times
pnpm db:studio  # View facilitators in Prisma Studio
```

**Audio upload failing**
```bash
# Verify AWS credentials
aws s3 ls s3://your-bucket-name

# Check S3 bucket permissions
```

## Support

For issues and questions:
- GitHub Issues: [repository-url]/issues
- Email: contact@vismayadialike.org

## License

MIT License - see LICENSE file for details

## Acknowledgments

Built with support from Vismaya Kalike community and facilitators.

---

**Status**: Phase 1 & 2 Complete ✅
- Foundation infrastructure ✅
- Multi-language voice agents ✅
- Ready for Vapi & AWS setup
