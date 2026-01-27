import OpenAI from 'openai';
import logger from '../utils/logger';
import { ExternalServiceError } from '../utils/errors';

interface TranscriptInsights {
  summary: string;
  themes: string[];
  tone: string;
  childReferences: string[];
  attendanceCount?: number;
  challengesFaced?: string;
  successStories?: string;
  experimentsTried?: string;
}

class AIProcessorService {
  private openai: OpenAI;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      logger.warn('OPENAI_API_KEY not configured. AI processing will not be available.');
    }

    this.openai = new OpenAI({
      apiKey: apiKey || 'dummy-key'
    });
  }

  /**
   * Process a transcript and extract insights using GPT-4
   * @param transcript - Full conversation transcript
   * @param language - Language of the conversation
   * @returns Extracted insights
   */
  async processTranscript(transcript: string, language: string): Promise<TranscriptInsights> {
    try {
      logger.info('Processing transcript with AI', {
        transcriptLength: transcript.length,
        language
      });

      const completion = await this.openai.chat.completions.create({
        model: "gpt-4-turbo",
        messages: [
          {
            role: "system",
            content: this.getSystemPrompt()
          },
          {
            role: "user",
            content: transcript
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      const result = JSON.parse(completion.choices[0].message.content || '{}');

      logger.info('Transcript processed successfully', {
        themes: result.themes?.length || 0,
        tone: result.tone
      });

      return {
        summary: result.summary || '',
        themes: result.themes || [],
        tone: result.tone || 'neutral',
        childReferences: result.childReferences || [],
        attendanceCount: result.attendanceCount,
        challengesFaced: result.challengesFaced,
        successStories: result.successStories,
        experimentsTried: result.experimentsTried
      };
    } catch (error: any) {
      logger.error('Failed to process transcript', {
        error: error.message,
        transcriptLength: transcript.length
      });
      throw new ExternalServiceError('OpenAI', `Failed to process transcript: ${error.message}`);
    }
  }

  private getSystemPrompt(): string {
    return `You are analyzing a conversation between a researcher and a learning facilitator from Vismaya Kalike, a community-led after-school learning program.

Extract the following from this conversation:

1. SUMMARY: Write a 2-3 paragraph narrative summary capturing:
   - What happened at the center that day
   - Any stories about specific children (keep them anonymous)
   - The facilitator's emotions and reflections
   - Any challenges or successes mentioned

2. KEY THEMES: Identify 3-5 themes from this list that were discussed:
   - Child agency/self-determination
   - Community engagement
   - Joyful learning
   - Conflict resolution
   - Academic progress (FLN)
   - Experiments/new activities
   - Facilitator growth
   - Parent interactions
   - Challenges faced

3. EMOTIONAL TONE: Classify overall tone as one of:
   - joyful, concerned, reflective, frustrated, inspired, neutral, mixed

4. CHILD REFERENCES: List any anonymized references to children (e.g., "a 10-year-old girl", "one child", "Child A")

5. STRUCTURED DATA (if mentioned):
   - Approximate attendance count (only if explicitly mentioned)
   - Specific activities or experiments tried
   - Any challenges faced
   - Success stories

CRITICAL PRIVACY REQUIREMENT:
- NEVER include real names of children
- Replace all child names with anonymous references like "one child", "a girl", "Child A"
- Do NOT include identifying details (addresses, parent names, specific locations)

Return the result as a JSON object with these exact keys:
{
  "summary": "string",
  "themes": ["string"],
  "tone": "string",
  "childReferences": ["string"],
  "attendanceCount": number | null,
  "challengesFaced": "string" | null,
  "successStories": "string" | null,
  "experimentsTried": "string" | null
}`;
  }

  /**
   * Generate a brief summary of insights for quick review
   * @param insights - Extracted insights
   * @returns Brief summary text
   */
  generateBriefSummary(insights: TranscriptInsights): string {
    const parts: string[] = [];

    if (insights.themes.length > 0) {
      parts.push(`Themes: ${insights.themes.join(', ')}`);
    }

    parts.push(`Tone: ${insights.tone}`);

    if (insights.childReferences.length > 0) {
      parts.push(`Children mentioned: ${insights.childReferences.length}`);
    }

    if (insights.attendanceCount) {
      parts.push(`Attendance: ~${insights.attendanceCount}`);
    }

    return parts.join(' | ');
  }
}

export const aiProcessorService = new AIProcessorService();
export default aiProcessorService;
