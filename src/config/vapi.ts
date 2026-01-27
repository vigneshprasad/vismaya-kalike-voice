import axios, { AxiosInstance } from 'axios';
import logger from '../utils/logger';
import { ExternalServiceError } from '../utils/errors';

class VapiClient {
  private client: AxiosInstance;
  private apiKey: string;
  private phoneNumberId: string;

  constructor() {
    this.apiKey = process.env.VAPI_API_KEY || '';
    this.phoneNumberId = process.env.VAPI_PHONE_NUMBER_ID || '';

    if (!this.apiKey) {
      logger.warn('VAPI_API_KEY not configured');
    }

    this.client = axios.create({
      baseURL: 'https://api.vapi.ai',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        const message = error.response?.data?.message || error.message;
        logger.error('Vapi API Error:', {
          status: error.response?.status,
          message,
          data: error.response?.data
        });
        throw new ExternalServiceError('Vapi', message);
      }
    );
  }

  async createCall(params: {
    assistant: any;
    customer: {
      number: string;
      name?: string;
    };
    metadata?: Record<string, any>;
  }) {
    try {
      const serverUrl = process.env.API_BASE_URL || 'https://vismaya-kalike-voice-production.up.railway.app';

      const response = await this.client.post('/call', {
        assistantId: params.assistant.id || undefined,
        assistant: params.assistant.id ? undefined : params.assistant,
        phoneNumberId: this.phoneNumberId,
        customer: params.customer,
        metadata: params.metadata,
        serverUrl: `${serverUrl}/api/webhooks/vapi`
      });

      logger.info('Vapi call created:', {
        callId: response.data.id,
        customer: params.customer.number
      });

      return response.data;
    } catch (error) {
      logger.error('Failed to create Vapi call:', error);
      throw error;
    }
  }

  async getCall(callId: string) {
    try {
      const response = await this.client.get(`/call/${callId}`);
      return response.data;
    } catch (error) {
      logger.error(`Failed to get call ${callId}:`, error);
      throw error;
    }
  }

  async listCalls(params?: {
    limit?: number;
    createdAtGt?: string;
    createdAtLt?: string;
  }) {
    try {
      const response = await this.client.get('/call', { params });
      return response.data;
    } catch (error) {
      logger.error('Failed to list calls:', error);
      throw error;
    }
  }

  async createAssistant(config: any) {
    try {
      const response = await this.client.post('/assistant', config);
      logger.info('Vapi assistant created:', {
        assistantId: response.data.id,
        name: config.name
      });
      return response.data;
    } catch (error) {
      logger.error('Failed to create Vapi assistant:', error);
      throw error;
    }
  }

  async updateAssistant(assistantId: string, config: any) {
    try {
      const response = await this.client.patch(`/assistant/${assistantId}`, config);
      logger.info('Vapi assistant updated:', { assistantId });
      return response.data;
    } catch (error) {
      logger.error(`Failed to update assistant ${assistantId}:`, error);
      throw error;
    }
  }

  verifyWebhookSignature(_payload: string, _signature: string): boolean {
    // TODO: Implement webhook signature verification
    // Vapi uses HMAC-SHA256 with the webhook secret
    const webhookSecret = process.env.VAPI_WEBHOOK_SECRET;
    if (!webhookSecret) {
      logger.warn('VAPI_WEBHOOK_SECRET not configured, skipping signature verification');
      return true;
    }

    // For now, return true. Implement proper verification based on Vapi docs
    return true;
  }
}

export const vapiClient = new VapiClient();
export default vapiClient;
