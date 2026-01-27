import cron from 'node-cron';
import prisma from '../config/database';
import vapiClient from '../config/vapi';
import getAssistantConfig from '../config/assistants';
import logger from '../utils/logger';
import { Language, LLMProvider } from '../utils/validation';

class SchedulerService {
  private schedulerEnabled: boolean;
  private cronJob: cron.ScheduledTask | null = null;

  constructor() {
    this.schedulerEnabled = process.env.SCHEDULER_ENABLED === 'true';
  }

  /**
   * Start the daily call scheduler
   * Runs every hour to check if any facilitators need calls
   */
  start() {
    if (!this.schedulerEnabled) {
      logger.info('Scheduler is disabled');
      return;
    }

    if (this.cronJob) {
      logger.warn('Scheduler already running');
      return;
    }

    // Run every hour at the top of the hour
    this.cronJob = cron.schedule('0 * * * *', async () => {
      logger.info('Scheduler tick: checking for scheduled calls');
      await this.checkAndInitiateCalls();
    });

    logger.info('Scheduler started successfully');
  }

  /**
   * Stop the scheduler
   */
  stop() {
    if (this.cronJob) {
      this.cronJob.stop();
      this.cronJob = null;
      logger.info('Scheduler stopped');
    }
  }

  /**
   * Check for facilitators who need calls and initiate them
   */
  async checkAndInitiateCalls() {
    try {
      const currentHour = new Date().getHours();
      const currentTime = `${currentHour.toString().padStart(2, '0')}:00`;

      logger.info('Checking for scheduled calls', { currentTime });

      // Find facilitators whose preferred call time matches current hour
      const facilitators = await prisma.facilitator.findMany({
        where: {
          isActive: true,
          consentGiven: true,
          preferredCallTime: {
            startsWith: `${currentHour.toString().padStart(2, '0')}:`
          }
        }
      });

      logger.info(`Found ${facilitators.length} facilitators scheduled for this hour`);

      for (const facilitator of facilitators) {
        await this.processFacilitatorCall(facilitator);
      }
    } catch (error: any) {
      logger.error('Error in scheduler:', {
        error: error.message,
        stack: error.stack
      });
    }
  }

  /**
   * Process a single facilitator's call
   */
  private async processFacilitatorCall(facilitator: any) {
    try {
      // Check if already called today
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const existingCall = await prisma.call.findFirst({
        where: {
          facilitatorId: facilitator.id,
          createdAt: { gte: todayStart },
          status: { in: ['completed', 'in-progress'] }
        }
      });

      if (existingCall) {
        logger.info(`Already called ${facilitator.name} today`, {
          facilitatorId: facilitator.id
        });
        return;
      }

      // Initiate call
      await this.initiateCall(facilitator.id);
    } catch (error: any) {
      logger.error(`Failed to process call for ${facilitator.name}:`, {
        facilitatorId: facilitator.id,
        error: error.message
      });
    }
  }

  /**
   * Initiate a call to a specific facilitator
   * @param facilitatorId - ID of the facilitator to call
   * @returns Created call record
   */
  async initiateCall(facilitatorId: string) {
    try {
      // Get facilitator details
      const facilitator = await prisma.facilitator.findUnique({
        where: { id: facilitatorId }
      });

      if (!facilitator) {
        throw new Error(`Facilitator ${facilitatorId} not found`);
      }

      if (!facilitator.isActive || !facilitator.consentGiven) {
        throw new Error(`Facilitator ${facilitator.name} is not active or has not given consent`);
      }

      logger.info(`Initiating call to ${facilitator.name}`, {
        facilitatorId,
        language: facilitator.primaryLanguage,
        llm: facilitator.preferredLLM
      });

      // Get assistant configuration
      const assistantConfig = getAssistantConfig(
        facilitator.primaryLanguage as Language,
        facilitator.preferredLLM as LLMProvider
      );

      // Create call via Vapi
      const vapiCall = await vapiClient.createCall({
        assistant: assistantConfig,
        customer: {
          number: facilitator.phoneNumber,
          name: facilitator.name
        },
        metadata: {
          facilitatorId: facilitator.id,
          language: facilitator.primaryLanguage,
          llmProvider: facilitator.preferredLLM,
          scheduledAt: new Date().toISOString()
        }
      });

      // Create call record in database
      const call = await prisma.call.create({
        data: {
          vapiCallId: vapiCall.id,
          facilitatorId: facilitator.id,
          status: 'initiated',
          language: facilitator.primaryLanguage,
          llmProvider: facilitator.preferredLLM
        }
      });

      logger.info(`Call initiated successfully for ${facilitator.name}`, {
        callId: call.id,
        vapiCallId: vapiCall.id
      });

      return call;
    } catch (error: any) {
      logger.error(`Failed to initiate call:`, {
        facilitatorId,
        error: error.message,
        stack: error.stack
      });
      throw error;
    }
  }

  /**
   * Manually trigger a check (useful for testing)
   */
  async triggerCheck() {
    logger.info('Manually triggering scheduler check');
    await this.checkAndInitiateCalls();
  }
}

export const schedulerService = new SchedulerService();
export default schedulerService;
