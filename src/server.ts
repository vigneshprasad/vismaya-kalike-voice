import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import { connectDatabase, disconnectDatabase } from './config/database';
import schedulerService from './services/scheduler';
import logger from './utils/logger';
import { handleError } from './utils/errors';

// Import routes
import facilitatorsRouter from './routes/facilitators';
import callsRouter from './routes/calls';
import reflectionsRouter from './routes/reflections';
import { handleVapiWebhook } from './webhooks/vapi.handler';

const app: express.Express = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.http(`${req.method} ${req.path}`, {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      userAgent: req.get('user-agent')
    });
  });

  next();
});

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API routes
app.use('/api/facilitators', facilitatorsRouter);
app.use('/api/calls', callsRouter);
app.use('/api/reflections', reflectionsRouter);

// Webhook routes
app.post('/api/webhooks/vapi', handleVapiWebhook);

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      message: 'Route not found',
      statusCode: 404,
      path: req.path
    }
  });
});

// Global error handler
app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  return handleError(error, res);
});

// Start server
async function startServer() {
  try {
    // Connect to database
    await connectDatabase();

    // Start scheduler
    schedulerService.start();

    // Start Express server
    app.listen(PORT, () => {
      logger.info(`Server started successfully`, {
        port: PORT,
        environment: process.env.NODE_ENV || 'development',
        nodeVersion: process.version
      });

      logger.info('Available endpoints:', {
        health: `http://localhost:${PORT}/health`,
        facilitators: `http://localhost:${PORT}/api/facilitators`,
        calls: `http://localhost:${PORT}/api/calls`,
        reflections: `http://localhost:${PORT}/api/reflections`,
        webhook: `http://localhost:${PORT}/api/webhooks/vapi`
      });
    });
  } catch (error: any) {
    logger.error('Failed to start server:', {
      error: error.message,
      stack: error.stack
    });
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  schedulerService.stop();
  await disconnectDatabase();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT signal received: closing HTTP server');
  schedulerService.stop();
  await disconnectDatabase();
  process.exit(0);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught Exception:', {
    error: error.message,
    stack: error.stack
  });
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: any) => {
  logger.error('Unhandled Rejection:', {
    reason: reason?.message || reason,
    stack: reason?.stack
  });
  process.exit(1);
});

// Start the server
startServer();

export default app;
