import { Router, Request, Response } from 'express';
import prisma from '../config/database';
import schedulerService from '../services/scheduler';
import storageService from '../services/storage';
import {
  InitiateCallSchema,
  safeValidateData
} from '../utils/validation';
import { NotFoundError, ValidationError, asyncHandler } from '../utils/errors';
import logger from '../utils/logger';

const router: Router = Router();

/**
 * GET /api/calls
 * List all calls
 */
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const {
    facilitatorId,
    status,
    language,
    limit = '50',
    offset = '0'
  } = req.query;

  const where: any = {};

  if (facilitatorId) {
    where.facilitatorId = facilitatorId;
  }

  if (status) {
    where.status = status;
  }

  if (language) {
    where.language = language;
  }

  const calls = await prisma.call.findMany({
    where,
    take: parseInt(limit as string),
    skip: parseInt(offset as string),
    orderBy: { createdAt: 'desc' },
    include: {
      facilitator: {
        select: {
          id: true,
          name: true,
          primaryLanguage: true
        }
      },
      reflection: {
        select: {
          id: true,
          summary: true,
          keyThemes: true,
          emotionalTone: true
        }
      }
    }
  });

  const total = await prisma.call.count({ where });

  res.json({
    success: true,
    data: {
      calls,
      pagination: {
        total,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      }
    }
  });
}));

/**
 * GET /api/calls/:id
 * Get a single call by ID
 */
router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;

  const call = await prisma.call.findUnique({
    where: { id },
    include: {
      facilitator: true
    }
  });

  if (!call) {
    throw new NotFoundError(`Call with ID ${id} not found`);
  }

  res.json({
    success: true,
    data: call
  });
}));

/**
 * POST /api/calls/initiate
 * Manually initiate a call to a facilitator
 */
router.post('/initiate', asyncHandler(async (req: Request, res: Response) => {
  // Validate request body
  const validationResult = safeValidateData(InitiateCallSchema, req.body);

  if (!validationResult.success) {
    throw new ValidationError(validationResult.error.errors[0].message);
  }

  const { facilitatorId } = validationResult.data;

  // Check if facilitator exists
  const facilitator = await prisma.facilitator.findUnique({
    where: { id: facilitatorId }
  });

  if (!facilitator) {
    throw new NotFoundError(`Facilitator with ID ${facilitatorId} not found`);
  }

  if (!facilitator.isActive || !facilitator.consentGiven) {
    throw new ValidationError('Facilitator is not active or has not given consent');
  }

  // Initiate call using scheduler service
  const call = await schedulerService.initiateCall(facilitatorId);

  logger.info('Call initiated manually', {
    callId: call.id,
    facilitatorId
  });

  res.status(201).json({
    success: true,
    data: call,
    message: 'Call initiated successfully'
  });
}));

/**
 * GET /api/calls/:id/audio
 * Get signed URL for audio recording
 */
router.get('/:id/audio', asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const download = typeof req.query.download === 'string' ? req.query.download : 'false';

  const call = await prisma.call.findUnique({
    where: { id }
  });

  if (!call) {
    throw new NotFoundError(`Call with ID ${id} not found`);
  }

  const audioUrl = call.audioUrl;

  if (!audioUrl || audioUrl === 'no-recording-available') {
    throw new NotFoundError('Audio recording not available for this call');
  }

  // Generate signed URL
  const signedUrl = await storageService.getSignedUrl(audioUrl);

  if (download === 'true') {
    // Redirect to download
    res.redirect(signedUrl);
  } else {
    res.json({
      success: true,
      data: {
        audioUrl: signedUrl,
        expiresIn: 3600 // 1 hour
      }
    });
  }
}));

/**
 * GET /api/calls/:id/transcript
 * Get transcript for a call
 */
router.get('/:id/transcript', asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;

  const call = await prisma.call.findUnique({
    where: { id }
  });

  if (!call) {
    throw new NotFoundError(`Call with ID ${id} not found`);
  }

  const reflection = await prisma.reflection.findFirst({
    where: { callId: call.id }
  });

  if (!reflection) {
    throw new NotFoundError('Transcript not available for this call');
  }

  res.json({
    success: true,
    data: {
      callId: call.id,
      facilitatorId: call.facilitatorId,
      transcript: reflection.fullTranscript,
      language: call.language,
      createdAt: call.createdAt
    }
  });
}));

/**
 * GET /api/calls/stats/summary
 * Get call statistics
 */
router.get('/stats/summary', asyncHandler(async (req: Request, res: Response) => {
  const {
    facilitatorId,
    startDate,
    endDate
  } = req.query;

  const where: any = {};

  if (facilitatorId) {
    where.facilitatorId = facilitatorId;
  }

  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) {
      where.createdAt.gte = new Date(startDate as string);
    }
    if (endDate) {
      where.createdAt.lte = new Date(endDate as string);
    }
  }

  const [
    totalCalls,
    completedCalls,
    failedCalls,
    avgDuration,
    totalCost
  ] = await Promise.all([
    prisma.call.count({ where }),
    prisma.call.count({ where: { ...where, status: 'completed' } }),
    prisma.call.count({ where: { ...where, status: 'failed' } }),
    prisma.call.aggregate({
      where: { ...where, status: 'completed' },
      _avg: { durationSeconds: true }
    }),
    prisma.call.aggregate({
      where,
      _sum: { costUsd: true }
    })
  ]);

  const completionRate = totalCalls > 0
    ? ((completedCalls / totalCalls) * 100).toFixed(2)
    : '0.00';

  res.json({
    success: true,
    data: {
      totalCalls,
      completedCalls,
      failedCalls,
      completionRate: `${completionRate}%`,
      avgDurationSeconds: Math.round(avgDuration._avg.durationSeconds || 0),
      totalCostUsd: totalCost._sum.costUsd?.toNumber() || 0
    }
  });
}));

export default router;
