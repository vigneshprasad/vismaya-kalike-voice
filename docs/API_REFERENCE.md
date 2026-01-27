# API Reference

Complete API documentation for the Vika Voice Agent system.

## Base URL

```
Development: http://localhost:3000
Production: https://your-domain.com
```

## Authentication

Currently, the API does not require authentication. In production, add JWT-based auth.

## Response Format

All API responses follow this structure:

```json
{
  "success": true,
  "data": { ... },
  "error": { ... }  // Only present on errors
}
```

---

## Facilitators

### List Facilitators

**GET** `/api/facilitators`

Query Parameters:
- `isActive` (boolean): Filter by active status
- `primaryLanguage` (string): Filter by language (kannada, hindi, tamil, english)
- `limit` (number): Results per page (default: 50)
- `offset` (number): Pagination offset (default: 0)

Example:
```bash
curl "http://localhost:3000/api/facilitators?isActive=true&limit=10"
```

Response:
```json
{
  "success": true,
  "data": {
    "facilitators": [
      {
        "id": "uuid",
        "name": "Priya Kumar",
        "phoneNumber": "+919876543210",
        "primaryLanguage": "kannada",
        "preferredLLM": "gpt-4",
        "preferredCallTime": "19:00",
        "centerLocation": "Hosapete",
        "isActive": true,
        "consentGiven": true,
        "_count": {
          "calls": 5,
          "reflections": 4
        }
      }
    ],
    "pagination": {
      "total": 35,
      "limit": 10,
      "offset": 0
    }
  }
}
```

### Get Facilitator

**GET** `/api/facilitators/:id`

Example:
```bash
curl "http://localhost:3000/api/facilitators/uuid-here"
```

### Create Facilitator

**POST** `/api/facilitators`

Request Body:
```json
{
  "name": "Priya Kumar",
  "phoneNumber": "+919876543210",
  "primaryLanguage": "kannada",
  "preferredLLM": "gpt-4",
  "preferredCallTime": "19:00",
  "centerLocation": "Hosapete, Karnataka",
  "consentGiven": true
}
```

Validation:
- `name`: Required, non-empty string
- `phoneNumber`: Required, valid E.164 format (+91XXXXXXXXXX)
- `primaryLanguage`: Required, one of: kannada, hindi, tamil, english
- `preferredLLM`: Optional, one of: gpt-4, gemini (default: gpt-4)
- `preferredCallTime`: Optional, HH:MM format (default: 19:00)
- `centerLocation`: Required, non-empty string
- `consentGiven`: Optional, boolean (default: false)

### Update Facilitator

**PATCH** `/api/facilitators/:id`

Request Body (all fields optional):
```json
{
  "name": "Updated Name",
  "preferredCallTime": "20:00",
  "preferredLLM": "gemini",
  "isActive": false
}
```

### Deactivate Facilitator

**DELETE** `/api/facilitators/:id`

Soft deletes by setting `isActive=false` and `consentGiven=false`.

### Get Facilitator's Calls

**GET** `/api/facilitators/:id/calls`

Query Parameters:
- `limit` (number): Results per page
- `offset` (number): Pagination offset

### Get Facilitator's Reflections

**GET** `/api/facilitators/:id/reflections`

Query Parameters:
- `limit` (number): Results per page
- `offset` (number): Pagination offset

---

## Calls

### List Calls

**GET** `/api/calls`

Query Parameters:
- `facilitatorId` (string): Filter by facilitator
- `status` (string): Filter by status (initiated, in-progress, completed, failed, no-answer)
- `language` (string): Filter by language
- `limit` (number): Results per page
- `offset` (number): Pagination offset

Example:
```bash
curl "http://localhost:3000/api/calls?status=completed&limit=20"
```

Response:
```json
{
  "success": true,
  "data": {
    "calls": [
      {
        "id": "uuid",
        "vapiCallId": "vapi-call-id",
        "status": "completed",
        "language": "kannada",
        "llmProvider": "gpt-4",
        "durationSeconds": 347,
        "costUsd": "0.6200",
        "startedAt": "2024-01-15T19:00:00Z",
        "endedAt": "2024-01-15T19:05:47Z",
        "facilitator": {
          "id": "uuid",
          "name": "Priya Kumar",
          "primaryLanguage": "kannada"
        },
        "reflection": {
          "id": "uuid",
          "summary": "...",
          "keyThemes": ["child agency", "joyful learning"],
          "emotionalTone": "joyful"
        }
      }
    ],
    "pagination": {
      "total": 150,
      "limit": 20,
      "offset": 0
    }
  }
}
```

### Get Call

**GET** `/api/calls/:id`

Returns full call details including facilitator and reflection.

### Initiate Call

**POST** `/api/calls/initiate`

Request Body:
```json
{
  "facilitatorId": "uuid-here"
}
```

Initiates an immediate call to the facilitator. Checks:
- Facilitator exists and is active
- Facilitator has given consent
- Hasn't been called today (can override for testing)

Response:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "vapiCallId": "vapi-call-id",
    "status": "initiated",
    "facilitatorId": "uuid",
    "language": "kannada",
    "llmProvider": "gpt-4"
  },
  "message": "Call initiated successfully"
}
```

### Get Call Audio

**GET** `/api/calls/:id/audio`

Query Parameters:
- `download` (boolean): If true, redirects to download URL

Returns signed S3 URL (expires in 1 hour):
```json
{
  "success": true,
  "data": {
    "audioUrl": "https://s3.amazonaws.com/...",
    "expiresIn": 3600
  }
}
```

### Get Call Transcript

**GET** `/api/calls/:id/transcript`

Returns full conversation transcript:
```json
{
  "success": true,
  "data": {
    "callId": "uuid",
    "facilitatorId": "uuid",
    "transcript": "Full conversation text...",
    "language": "kannada",
    "createdAt": "2024-01-15T19:00:00Z"
  }
}
```

### Get Call Statistics

**GET** `/api/calls/stats/summary`

Query Parameters:
- `facilitatorId` (string): Filter by facilitator
- `startDate` (ISO date): Start of date range
- `endDate` (ISO date): End of date range

Example:
```bash
curl "http://localhost:3000/api/calls/stats/summary?startDate=2024-01-01&endDate=2024-01-31"
```

Response:
```json
{
  "success": true,
  "data": {
    "totalCalls": 1050,
    "completedCalls": 945,
    "failedCalls": 15,
    "completionRate": "90.00%",
    "avgDurationSeconds": 347,
    "totalCostUsd": 651.90
  }
}
```

---

## Reflections

### List Reflections

**GET** `/api/reflections`

Query Parameters:
- `facilitatorId` (string): Filter by facilitator
- `theme` (string): Filter by specific theme
- `tone` (string): Filter by emotional tone
- `limit` (number): Results per page
- `offset` (number): Pagination offset

Example:
```bash
curl "http://localhost:3000/api/reflections?theme=child+agency&limit=10"
```

Response:
```json
{
  "success": true,
  "data": {
    "reflections": [
      {
        "id": "uuid",
        "summary": "Today at the center, a group of children decided to organize their own reading circle...",
        "keyThemes": [
          "child agency",
          "joyful learning",
          "peer collaboration"
        ],
        "emotionalTone": "inspired",
        "childrenMentioned": [
          "a 10-year-old girl",
          "one child"
        ],
        "attendanceCount": 12,
        "facilitator": {
          "name": "Priya Kumar",
          "centerLocation": "Hosapete"
        },
        "call": {
          "durationSeconds": 347,
          "language": "kannada",
          "createdAt": "2024-01-15T19:00:00Z"
        }
      }
    ],
    "pagination": {
      "total": 500,
      "limit": 10,
      "offset": 0
    }
  }
}
```

### Get Reflection

**GET** `/api/reflections/:id`

Returns full reflection with facilitator and call details.

### Get Reflection Audio

**GET** `/api/reflections/:id/audio`

Query Parameters:
- `download` (boolean): If true, redirects to download

Returns signed S3 URL for audio file.

### Get Theme Summary

**GET** `/api/reflections/themes/summary`

Query Parameters:
- `facilitatorId` (string): Filter by facilitator
- `startDate` (ISO date): Start of date range
- `endDate` (ISO date): End of date range

Returns theme distribution across reflections:
```json
{
  "success": true,
  "data": {
    "totalReflections": 500,
    "themes": [
      {
        "theme": "child agency",
        "count": 234
      },
      {
        "theme": "joyful learning",
        "count": 189
      },
      {
        "theme": "community engagement",
        "count": 145
      }
    ]
  }
}
```

### Export Reflections

**GET** `/api/reflections/export`

Query Parameters:
- `facilitatorId` (string): Filter by facilitator
- `startDate` (ISO date): Start of date range
- `endDate` (ISO date): End of date range

Downloads JSON file with all reflections:
```json
{
  "exportedAt": "2024-01-20T10:30:00Z",
  "totalRecords": 500,
  "data": [...]
}
```

---

## Webhooks

### Vapi Webhook

**POST** `/api/webhooks/vapi`

Receives events from Vapi. Called automatically by Vapi service.

Event Types:
- `call-started`: Call connected
- `call-ended`: Call completed or failed
- `transcript`: Real-time transcript chunk
- `function-call`: AI requested function execution
- `status-update`: Call status changed

Request Body (example):
```json
{
  "type": "call-ended",
  "call": {
    "id": "vapi-call-id",
    "status": "completed",
    "duration": 347,
    "cost": 0.62,
    "transcript": "Full conversation...",
    "recordingUrl": "https://...",
    "metadata": {
      "facilitatorId": "uuid",
      "language": "kannada",
      "llmProvider": "gpt-4"
    }
  }
}
```

---

## Error Responses

All errors follow this format:

```json
{
  "success": false,
  "error": {
    "message": "Error description",
    "statusCode": 400
  }
}
```

### Common Error Codes

- `400` - Validation error (invalid request data)
- `404` - Resource not found
- `409` - Conflict (e.g., duplicate phone number)
- `500` - Internal server error
- `503` - External service error (Vapi, AWS, OpenAI)

---

## Rate Limiting

Currently no rate limiting. In production, implement:
- 100 requests per minute per IP
- 1000 requests per hour per IP

---

## Pagination

All list endpoints support pagination:

```
?limit=50&offset=0
```

Response includes pagination metadata:
```json
{
  "pagination": {
    "total": 500,
    "limit": 50,
    "offset": 0
  }
}
```

---

## Filtering & Sorting

### Date Filters

Use ISO 8601 format:
```
?startDate=2024-01-01T00:00:00Z&endDate=2024-01-31T23:59:59Z
```

### Sorting

Most endpoints sort by `createdAt` descending (newest first).

---

## WebSocket Support

Not currently implemented. Future: Real-time call status updates.

---

## SDK / Client Libraries

Currently no official SDKs. Use standard HTTP clients:

**JavaScript/TypeScript:**
```typescript
const response = await fetch('http://localhost:3000/api/facilitators', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'Priya Kumar',
    phoneNumber: '+919876543210',
    // ...
  })
});
const data = await response.json();
```

**cURL:**
```bash
curl -X POST http://localhost:3000/api/facilitators \
  -H "Content-Type: application/json" \
  -d '{"name":"Priya Kumar","phoneNumber":"+919876543210"}'
```

---

## Changelog

### v1.0.0 (Current)
- Initial release
- Multi-language voice agents (Kannada, Hindi, Tamil, English)
- GPT-4 and Gemini LLM support
- Daily call scheduling
- Audio recording and transcription
- AI-powered reflection analysis
- Data export capabilities
