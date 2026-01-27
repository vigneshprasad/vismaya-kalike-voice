import { Router, Request, Response } from 'express';
import prisma from '../config/database';
import {
  CreateFacilitatorSchema,
  UpdateFacilitatorSchema,
  safeValidateData
} from '../utils/validation';
import { NotFoundError, ValidationError, ConflictError, asyncHandler } from '../utils/errors';
import logger from '../utils/logger';

const router: Router = Router();

/**
 * GET /api/facilitators
 * List all facilitators
 */
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const isActive = typeof req.query.isActive === 'string' ? req.query.isActive : undefined;
  const primaryLanguage = typeof req.query.primaryLanguage === 'string' ? req.query.primaryLanguage : undefined;
  const limit = typeof req.query.limit === 'string' ? req.query.limit : '50';
  const offset = typeof req.query.offset === 'string' ? req.query.offset : '0';

  const where: any = {};

  if (isActive !== undefined) {
    where.isActive = isActive === 'true';
  }

  if (primaryLanguage) {
    where.primaryLanguage = primaryLanguage;
  }

  const facilitators = await prisma.facilitator.findMany({
    where,
    take: parseInt(limit as string),
    skip: parseInt(offset as string),
    orderBy: { createdAt: 'desc' },
    include: {
      _count: {
        select: {
          calls: true,
          reflections: true
        }
      }
    }
  });

  const total = await prisma.facilitator.count({ where });

  res.json({
    success: true,
    data: {
      facilitators,
      pagination: {
        total,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      }
    }
  });
}));

/**
 * GET /api/facilitators/:id
 * Get a single facilitator by ID
 */
router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;

  const facilitator = await prisma.facilitator.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          calls: true,
          reflections: true
        }
      }
    }
  });

  if (!facilitator) {
    throw new NotFoundError(`Facilitator with ID ${id} not found`);
  }

  res.json({
    success: true,
    data: facilitator
  });
}));

/**
 * POST /api/facilitators
 * Create a new facilitator
 */
router.post('/', asyncHandler(async (req: Request, res: Response) => {
  // Validate request body
  const validationResult = safeValidateData(CreateFacilitatorSchema, req.body);

  if (!validationResult.success) {
    throw new ValidationError(validationResult.error.errors[0].message);
  }

  const data = validationResult.data;

  // Check if phone number already exists
  const existing = await prisma.facilitator.findUnique({
    where: { phoneNumber: data.phoneNumber }
  });

  if (existing) {
    throw new ConflictError(`Facilitator with phone number ${data.phoneNumber} already exists`);
  }

  // Create facilitator
  const facilitator = await prisma.facilitator.create({
    data: {
      name: data.name,
      phoneNumber: data.phoneNumber,
      primaryLanguage: data.primaryLanguage,
      preferredLLM: data.preferredLLM,
      timezone: data.timezone,
      preferredCallTime: data.preferredCallTime,
      centerLocation: data.centerLocation,
      consentGiven: data.consentGiven
    }
  });

  logger.info('Facilitator created', {
    facilitatorId: facilitator.id,
    name: facilitator.name
  });

  res.status(201).json({
    success: true,
    data: facilitator
  });
}));

/**
 * PATCH /api/facilitators/:id
 * Update a facilitator
 */
router.patch('/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;

  // Validate request body
  const validationResult = safeValidateData(UpdateFacilitatorSchema, req.body);

  if (!validationResult.success) {
    throw new ValidationError(validationResult.error.errors[0].message);
  }

  const data = validationResult.data;

  // Check if facilitator exists
  const existing = await prisma.facilitator.findUnique({
    where: { id }
  });

  if (!existing) {
    throw new NotFoundError(`Facilitator with ID ${id} not found`);
  }

  // If phone number is being updated, check for conflicts
  if (data.phoneNumber && data.phoneNumber !== existing.phoneNumber) {
    const conflict = await prisma.facilitator.findUnique({
      where: { phoneNumber: data.phoneNumber }
    });

    if (conflict) {
      throw new ConflictError(`Phone number ${data.phoneNumber} is already in use`);
    }
  }

  // Update facilitator
  const facilitator = await prisma.facilitator.update({
    where: { id },
    data
  });

  logger.info('Facilitator updated', {
    facilitatorId: facilitator.id,
    changes: Object.keys(data)
  });

  res.json({
    success: true,
    data: facilitator
  });
}));

/**
 * DELETE /api/facilitators/:id
 * Deactivate a facilitator (soft delete)
 */
router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;

  const facilitator = await prisma.facilitator.findUnique({
    where: { id }
  });

  if (!facilitator) {
    throw new NotFoundError(`Facilitator with ID ${id} not found`);
  }

  // Soft delete by deactivating
  await prisma.facilitator.update({
    where: { id },
    data: {
      isActive: false,
      consentGiven: false
    }
  });

  logger.info('Facilitator deactivated', {
    facilitatorId: id,
    name: facilitator.name
  });

  res.json({
    success: true,
    message: 'Facilitator deactivated successfully'
  });
}));

/**
 * GET /api/facilitators/:id/calls
 * Get all calls for a facilitator
 */
router.get('/:id/calls', asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const limit = typeof req.query.limit === 'string' ? req.query.limit : '50';
  const offset = typeof req.query.offset === 'string' ? req.query.offset : '0';

  const facilitator = await prisma.facilitator.findUnique({
    where: { id }
  });

  if (!facilitator) {
    throw new NotFoundError(`Facilitator with ID ${id} not found`);
  }

  const calls = await prisma.call.findMany({
    where: { facilitatorId: id },
    take: parseInt(limit as string),
    skip: parseInt(offset as string),
    orderBy: { createdAt: 'desc' }
  });

  const total = await prisma.call.count({
    where: { facilitatorId: id }
  });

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
 * GET /api/facilitators/:id/reflections
 * Get all reflections for a facilitator
 */
router.get('/:id/reflections', asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const limit = typeof req.query.limit === 'string' ? req.query.limit : '50';
  const offset = typeof req.query.offset === 'string' ? req.query.offset : '0';

  const facilitator = await prisma.facilitator.findUnique({
    where: { id }
  });

  if (!facilitator) {
    throw new NotFoundError(`Facilitator with ID ${id} not found`);
  }

  const reflections = await prisma.reflection.findMany({
    where: { facilitatorId: id },
    take: parseInt(limit as string),
    skip: parseInt(offset as string),
    orderBy: { createdAt: 'desc' },
    include: {
      call: {
        select: {
          vapiCallId: true,
          status: true,
          durationSeconds: true,
          createdAt: true
        }
      }
    }
  });

  const total = await prisma.reflection.count({
    where: { facilitatorId: id }
  });

  res.json({
    success: true,
    data: {
      reflections,
      pagination: {
        total,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      }
    }
  });
}));

export default router;
