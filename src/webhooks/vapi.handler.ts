import { Request, Response } from 'express';
import prisma from '../config/database';
import storageService from '../services/storage';
import aiProcessorService from '../services/ai-processor';
import logger from '../utils/logger';
import { handleError } from '../utils/errors';

/**
 * Main webhook handler for all Vapi events
 */
export async function handleVapiWebhook(req: Request, res: Response): Promise<void> {
  const event = req.body;

  try {
    logger.info('Received Vapi webhook', {
      type: event.type,
      callId: event.call?.id
    });

    switch (event.type) {
      case 'call-started':
        await handleCallStarted(event);
        break;

      case 'function-call':
        await handleFunctionCall(event, res);
        return;

      case 'call-ended':
        await handleCallEnded(event);
        break;

      case 'transcript':
        await handleTranscriptChunk(event);
        break;

      case 'status-update':
        await handleStatusUpdate(event);
        break;

      default:
        logger.debug('Unhandled webhook event type:', { type: event.type });
    }

    res.status(200).json({ success: true });
  } catch (error: any) {
    logger.error('Webhook handler error:', {
      type: event.type,
      error: error.message,
      stack: error.stack
    });
    handleError(error, res);
  }
}

/**
 * Handle call-started event
 */
async function handleCallStarted(event: any) {
  const facilitatorId = event.call.metadata?.facilitatorId;
  const vapiCallId = event.call.id;

  if (!facilitatorId) {
    logger.warn('Call started without facilitatorId in metadata', { vapiCallId });
    return;
  }

  logger.info('Call started', { facilitatorId, vapiCallId });

  // Update or create call record
  const existingCall = await prisma.call.findUnique({
    where: { vapiCallId }
  });

  if (existingCall) {
    await prisma.call.update({
      where: { vapiCallId },
      data: {
        status: 'in-progress',
        startedAt: new Date()
      }
    });
  } else {
    await prisma.call.create({
      data: {
        vapiCallId,
        facilitatorId,
        status: 'in-progress',
        language: event.call.metadata?.language || 'unknown',
        llmProvider: event.call.metadata?.llmProvider || 'gpt-4',
        startedAt: new Date()
      }
    });
  }
}

/**
 * Handle function-call event (for metadata collection)
 */
async function handleFunctionCall(event: any, res: Response) {
  const functionName = event.functionCall?.name;
  const parameters = event.functionCall?.parameters;

  logger.info('Function call received', {
    functionName,
    parameters
  });

  if (functionName === 'save_call_metadata') {
    // Store metadata temporarily (will be used when processing reflection)
    const vapiCallId = event.call.id;

    // You could store this in a separate table or add to call metadata
    logger.info('Metadata saved for call', {
      vapiCallId,
      metadata: parameters
    });

    return res.status(200).json({
      success: true,
      message: 'Metadata saved successfully'
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Function call processed'
  });
}

/**
 * Handle call-ended event
 */
async function handleCallEnded(event: any) {
  const vapiCallId = event.call.id;
  const callData = event.call;

  logger.info('Call ended', {
    vapiCallId,
    status: callData.status,
    duration: callData.duration
  });

  // Find call in database
  const call = await prisma.call.findUnique({
    where: { vapiCallId },
    include: { facilitator: true }
  });

  if (!call) {
    logger.warn('Call not found in database', { vapiCallId });
    return;
  }

  // Update call record
  await prisma.call.update({
    where: { id: call.id },
    data: {
      status: callData.status || 'completed',
      endedAt: new Date(),
      durationSeconds: callData.duration,
      costUsd: callData.cost,
      errorMessage: callData.error?.message
    }
  });

  // If call was successful, process transcript and create reflection
  if (callData.status === 'completed' && callData.transcript) {
    await processAndStoreReflection(call, callData);
  } else {
    logger.info('Call not completed successfully, skipping reflection creation', {
      callId: call.id,
      status: callData.status
    });
  }
}

/**
 * Handle transcript chunk (real-time transcript updates)
 */
async function handleTranscriptChunk(event: any) {
  // For now, just log. Could be used for real-time monitoring
  logger.debug('Transcript chunk received', {
    callId: event.call.id,
    text: event.transcript?.text
  });
}

/**
 * Handle status-update event
 */
async function handleStatusUpdate(event: any) {
  const vapiCallId = event.call.id;
  const status = event.status;

  logger.info('Status update received', { vapiCallId, status });

  // Update call status if it exists
  const call = await prisma.call.findUnique({
    where: { vapiCallId }
  });

  if (call) {
    await prisma.call.update({
      where: { vapiCallId },
      data: { status }
    });
  }
}

/**
 * Process transcript and store reflection
 */
async function processAndStoreReflection(call: any, callData: any) {
  try {
    logger.info('Processing and storing reflection', {
      callId: call.id,
      facilitatorId: call.facilitatorId
    });

    // Upload audio to S3 (if recording URL is available)
    let audioUrl = '';
    if (callData.recordingUrl) {
      const audioKey = storageService.generateAudioKey(call.id, call.facilitatorId);
      audioUrl = await storageService.uploadFromUrl(callData.recordingUrl, audioKey);
    } else {
      logger.warn('No recording URL provided', { callId: call.id });
    }

    // Process transcript with AI
    const insights = await aiProcessorService.processTranscript(
      callData.transcript,
      call.language
    );

    // Create reflection record
    const reflection = await prisma.reflection.create({
      data: {
        callId: call.id,
        facilitatorId: call.facilitatorId,
        fullTranscript: callData.transcript,
        audioUrl: audioUrl || 'no-recording-available',
        summary: insights.summary,
        keyThemes: insights.themes,
        emotionalTone: insights.tone,
        childrenMentioned: insights.childReferences,
        attendanceCount: insights.attendanceCount,
        challengesFaced: insights.challengesFaced,
        successStories: insights.successStories,
        experimentsTried: insights.experimentsTried
      }
    });

    logger.info('Reflection created successfully', {
      reflectionId: reflection.id,
      callId: call.id,
      themes: insights.themes
    });

    // Update call with transcript URL (could store separately if needed)
    await prisma.call.update({
      where: { id: call.id },
      data: {
        audioUrl,
        transcriptUrl: `reflection:${reflection.id}`
      }
    });
  } catch (error: any) {
    logger.error('Failed to process and store reflection', {
      callId: call.id,
      error: error.message,
      stack: error.stack
    });
    // Don't throw - we don't want to fail the webhook response
  }
}
