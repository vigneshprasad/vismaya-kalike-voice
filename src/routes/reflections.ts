import { Router, Request, Response } from 'express';
import prisma from '../config/database';
import storageService from '../services/storage';
import { NotFoundError, asyncHandler } from '../utils/errors';

const router: Router = Router();

/**
 * GET /api/reflections
 * List all reflections
 */
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const facilitatorId = typeof req.query.facilitatorId === 'string' ? req.query.facilitatorId : undefined;
  const theme = typeof req.query.theme === 'string' ? req.query.theme : undefined;
  const tone = typeof req.query.tone === 'string' ? req.query.tone : undefined;
  const limit = typeof req.query.limit === 'string' ? req.query.limit : '50';
  const offset = typeof req.query.offset === 'string' ? req.query.offset : '0';

  const where: any = {};

  if (facilitatorId) {
    where.facilitatorId = facilitatorId;
  }

  if (theme) {
    where.keyThemes = {
      has: theme
    };
  }

  if (tone) {
    where.emotionalTone = tone;
  }

  const reflections = await prisma.reflection.findMany({
    where,
    take: parseInt(limit as string),
    skip: parseInt(offset as string),
    orderBy: { createdAt: 'desc' },
    include: {
      facilitator: {
        select: {
          id: true,
          name: true,
          centerLocation: true
        }
      },
      call: {
        select: {
          id: true,
          vapiCallId: true,
          durationSeconds: true,
          language: true,
          llmProvider: true,
          createdAt: true
        }
      }
    }
  });

  const total = await prisma.reflection.count({ where });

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

/**
 * GET /api/reflections/:id
 * Get a single reflection by ID
 */
router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;

  const reflection = await prisma.reflection.findUnique({
    where: { id },
    include: {
      facilitator: true,
      call: true
    }
  });

  if (!reflection) {
    throw new NotFoundError(`Reflection with ID ${id} not found`);
  }

  res.json({
    success: true,
    data: reflection
  });
}));

/**
 * GET /api/reflections/:id/audio
 * Get signed URL for reflection audio
 */
router.get('/:id/audio', asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const download = typeof req.query.download === 'string' ? req.query.download : 'false';

  const reflection = await prisma.reflection.findUnique({
    where: { id }
  });

  if (!reflection) {
    throw new NotFoundError(`Reflection with ID ${id} not found`);
  }

  if (!reflection.audioUrl || reflection.audioUrl === 'no-recording-available') {
    throw new NotFoundError('Audio recording not available for this reflection');
  }

  // Generate signed URL
  const signedUrl = await storageService.getSignedUrl(reflection.audioUrl);

  if (download === 'true') {
    res.redirect(signedUrl);
  } else {
    res.json({
      success: true,
      data: {
        audioUrl: signedUrl,
        expiresIn: 3600
      }
    });
  }
}));

/**
 * GET /api/reflections/themes/summary
 * Get theme distribution across all reflections
 */
router.get('/themes/summary', asyncHandler(async (req: Request, res: Response) => {
  const facilitatorId = typeof req.query.facilitatorId === 'string' ? req.query.facilitatorId : undefined;
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;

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

  const reflections = await prisma.reflection.findMany({
    where,
    select: {
      keyThemes: true
    }
  });

  // Count theme occurrences
  const themeCounts: Record<string, number> = {};
  reflections.forEach(reflection => {
    reflection.keyThemes.forEach(theme => {
      themeCounts[theme] = (themeCounts[theme] || 0) + 1;
    });
  });

  // Sort by frequency
  const sortedThemes = Object.entries(themeCounts)
    .sort(([, a], [, b]) => b - a)
    .map(([theme, count]) => ({ theme, count }));

  res.json({
    success: true,
    data: {
      totalReflections: reflections.length,
      themes: sortedThemes
    }
  });
}));

/**
 * GET /api/reflections/export
 * Export reflections as JSON
 */
router.get('/export', asyncHandler(async (req: Request, res: Response) => {
  const facilitatorId = typeof req.query.facilitatorId === 'string' ? req.query.facilitatorId : undefined;
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;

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

  const reflections = await prisma.reflection.findMany({
    where,
    orderBy: { createdAt: 'asc' },
    include: {
      facilitator: {
        select: {
          name: true,
          centerLocation: true,
          primaryLanguage: true
        }
      },
      call: {
        select: {
          durationSeconds: true,
          language: true,
          llmProvider: true,
          createdAt: true
        }
      }
    }
  });

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename=reflections-export.json');
  res.json({
    exportedAt: new Date().toISOString(),
    totalRecords: reflections.length,
    data: reflections
  });
}));

export default router;
