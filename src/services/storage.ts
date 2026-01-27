import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import axios from 'axios';
import logger from '../utils/logger';
import { ExternalServiceError } from '../utils/errors';

class StorageService {
  private s3Client: S3Client;
  private bucketName: string;

  constructor() {
    const region = process.env.AWS_REGION || 'us-east-1';
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    this.bucketName = process.env.S3_BUCKET_NAME || 'vika-voice-recordings';

    if (!accessKeyId || !secretAccessKey) {
      logger.warn('AWS credentials not configured. S3 storage will not be available.');
    }

    this.s3Client = new S3Client({
      region,
      credentials: accessKeyId && secretAccessKey ? {
        accessKeyId,
        secretAccessKey
      } : undefined
    });
  }

  /**
   * Upload audio file from URL to S3
   * @param sourceUrl - URL of the audio file to download
   * @param destinationKey - S3 key where file will be stored
   * @returns S3 URL of the uploaded file
   */
  async uploadFromUrl(sourceUrl: string, destinationKey: string): Promise<string> {
    try {
      logger.info('Downloading audio from URL', { sourceUrl, destinationKey });

      // Download audio from source URL
      const response = await axios.get(sourceUrl, {
        responseType: 'arraybuffer',
        timeout: 60000 // 60 second timeout
      });

      logger.info('Audio downloaded, uploading to S3', {
        size: response.data.length,
        destinationKey
      });

      // Upload to S3
      await this.s3Client.send(new PutObjectCommand({
        Bucket: this.bucketName,
        Key: destinationKey,
        Body: response.data,
        ContentType: 'audio/mpeg',
        ServerSideEncryption: 'AES256' // Encrypt at rest
      }));

      const s3Url = `s3://${this.bucketName}/${destinationKey}`;
      logger.info('Audio uploaded to S3 successfully', { s3Url });

      return s3Url;
    } catch (error: any) {
      logger.error('Failed to upload audio to S3', {
        error: error.message,
        sourceUrl,
        destinationKey
      });
      throw new ExternalServiceError('S3', `Failed to upload audio: ${error.message}`);
    }
  }

  /**
   * Get a signed URL for downloading an audio file from S3
   * @param s3Key - S3 key (can be full s3:// URL or just the key)
   * @param expiresIn - URL expiration time in seconds (default: 1 hour)
   * @returns Signed URL
   */
  async getSignedUrl(s3Key: string, expiresIn: number = 3600): Promise<string> {
    try {
      // Extract key from s3:// URL if provided
      const key = s3Key.startsWith('s3://')
        ? s3Key.replace(`s3://${this.bucketName}/`, '')
        : s3Key;

      logger.debug('Generating signed URL', { key, expiresIn });

      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key
      });

      const signedUrl = await getSignedUrl(this.s3Client, command, { expiresIn });
      logger.debug('Signed URL generated', { key });

      return signedUrl;
    } catch (error: any) {
      logger.error('Failed to generate signed URL', {
        error: error.message,
        s3Key
      });
      throw new ExternalServiceError('S3', `Failed to generate signed URL: ${error.message}`);
    }
  }

  /**
   * Delete an audio file from S3
   * @param s3Key - S3 key (can be full s3:// URL or just the key)
   */
  async deleteFile(s3Key: string): Promise<void> {
    try {
      const key = s3Key.startsWith('s3://')
        ? s3Key.replace(`s3://${this.bucketName}/`, '')
        : s3Key;

      logger.info('Deleting file from S3', { key });

      const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
      await this.s3Client.send(new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: key
      }));

      logger.info('File deleted from S3', { key });
    } catch (error: any) {
      logger.error('Failed to delete file from S3', {
        error: error.message,
        s3Key
      });
      throw new ExternalServiceError('S3', `Failed to delete file: ${error.message}`);
    }
  }

  /**
   * Generate S3 key for a reflection audio file
   * @param callId - Unique call ID
   * @param facilitatorId - Facilitator ID
   * @returns S3 key
   */
  generateAudioKey(callId: string, facilitatorId: string): string {
    const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    return `reflections/${date}/${facilitatorId}/${callId}.mp3`;
  }
}

export const storageService = new StorageService();
export default storageService;
