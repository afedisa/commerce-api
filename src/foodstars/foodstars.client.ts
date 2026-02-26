import { HttpService } from '@nestjs/axios';
import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';
import { RedisClientType, createClient } from 'redis';
import { firstValueFrom } from 'rxjs';

interface FoodStarsRatingResponse {
  rating: number;
}

@Injectable()
export class FoodStarsClient implements OnModuleDestroy {
  private readonly logger = new Logger(FoodStarsClient.name);
  private readonly baseUrl: string;
  private readonly redisUrl: string;
  private redisClient: RedisClientType | undefined;
  private redisConnectPromise: Promise<RedisClientType> | undefined;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.baseUrl = this.configService.get<string>('FOODSTARS_BASE_URL', 'http://localhost:4000');
    this.redisUrl = this.configService.get<string>('REDIS_URL', 'redis://localhost:6379');
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redisClient?.isOpen) {
      await this.redisClient.quit();
    }
  }

  private getRedisClient(): RedisClientType {
    if (this.redisClient) {
      return this.redisClient;
    }

    this.redisClient = createClient({
      url: this.redisUrl,
    });

    this.redisClient.on('error', (error) => {
      this.logger.warn(`Redis unavailable for cache lookup: ${error.message}`);
    });

    return this.redisClient;
  }

  private async getCachedRating(commerceId: string): Promise<number | undefined> {
    try {
      const client = this.getRedisClient();

      if (!client.isOpen) {
        this.redisConnectPromise ??= client.connect().catch((error) => {
          this.redisConnectPromise = undefined;
          throw error;
        });
        await this.redisConnectPromise;
      }

      const cacheValue = await client.get(`foodstars:commerce:${commerceId}`);
      if (!cacheValue) {
        return undefined;
      }

      const parsedCache = JSON.parse(cacheValue) as { rating?: unknown };
      return typeof parsedCache.rating === 'number' ? parsedCache.rating : undefined;
    } catch (error) {
      this.logger.warn(
        `Error reading FoodStars cache for commerce ${commerceId}: ${(error as Error).message}`,
      );
      return undefined;
    }
  }

  private async cacheRating(commerceId: string, rating: number): Promise<void> {
    try {
      const client = this.getRedisClient();

      if (!client.isOpen) {
        this.redisConnectPromise ??= client.connect().catch((error) => {
          this.redisConnectPromise = undefined;
          throw error;
        });
        await this.redisConnectPromise;
      }

      await client.set(
        `foodstars:commerce:${commerceId}`,
        JSON.stringify({
          rating,
          timestampMs: Date.now(),
        }),
      );
    } catch (error) {
      this.logger.warn(
        `Error writing FoodStars cache for commerce ${commerceId}: ${(error as Error).message}`,
      );
    }
  }

  async getRating(commerceId: string): Promise<number> {
    const cachedRating = await this.getCachedRating(commerceId);
    if (cachedRating !== undefined) {
      return cachedRating;
    }

    try {
      const response = await firstValueFrom(
        this.httpService.get<FoodStarsRatingResponse>(`${this.baseUrl}/foodstars/${commerceId}/rating`),
      );

      await this.cacheRating(commerceId, response.data.rating);

      return response.data.rating;
    } catch (error) {
      const axiosError = error as AxiosError;

      if (axiosError.response?.status === 404) {
        throw new NotFoundException('FoodStars rating not found');
      }

      this.logger.error(`Error calling FoodStars for commerce ${commerceId}`, axiosError.message);
      throw new BadGatewayException('FoodStars service unavailable');
    }
  }
}
