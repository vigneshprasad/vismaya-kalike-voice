import { z } from 'zod';

// Language options
export const LanguageSchema = z.enum(['kannada', 'hindi', 'tamil', 'english']);
export type Language = z.infer<typeof LanguageSchema>;

// LLM provider options
export const LLMProviderSchema = z.enum(['gpt-4', 'gemini']);
export type LLMProvider = z.infer<typeof LLMProviderSchema>;

// Call status options
export const CallStatusSchema = z.enum([
  'initiated',
  'in-progress',
  'completed',
  'failed',
  'no-answer'
]);
export type CallStatus = z.infer<typeof CallStatusSchema>;

// Facilitator creation/update schema
export const CreateFacilitatorSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phoneNumber: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format'),
  primaryLanguage: LanguageSchema,
  preferredLLM: LLMProviderSchema.optional().default('gpt-4'),
  timezone: z.string().default('Asia/Kolkata'),
  preferredCallTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)').default('19:00'),
  centerLocation: z.string().min(1, 'Center location is required'),
  consentGiven: z.boolean().default(false)
});

export const UpdateFacilitatorSchema = CreateFacilitatorSchema.partial();

export type CreateFacilitatorInput = z.infer<typeof CreateFacilitatorSchema>;
export type UpdateFacilitatorInput = z.infer<typeof UpdateFacilitatorSchema>;

// Call initiation schema
export const InitiateCallSchema = z.object({
  facilitatorId: z.string().uuid('Invalid facilitator ID')
});

export type InitiateCallInput = z.infer<typeof InitiateCallSchema>;

// Metadata from function call schema
export const CallMetadataSchema = z.object({
  approximate_attendance: z.number().int().positive().optional(),
  main_topics: z.array(z.string()).optional(),
  emotional_tone: z.string().optional()
});

export type CallMetadata = z.infer<typeof CallMetadataSchema>;

// Helper to validate and parse data
export function validateData<T>(schema: z.ZodSchema<T>, data: unknown): T {
  return schema.parse(data);
}

// Helper to safely validate data
export function safeValidateData<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; error: z.ZodError } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, error: result.error };
}
