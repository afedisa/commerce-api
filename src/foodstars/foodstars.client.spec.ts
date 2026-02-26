import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { of, throwError } from 'rxjs';
import { AxiosError } from 'axios';
import { BadGatewayException, Logger, NotFoundException } from '@nestjs/common';
import { FoodStarsClient } from './foodstars.client';
import { createClient } from 'redis';

jest.mock('redis', () => ({
  createClient: jest.fn(),
}));

describe('FoodStarsClient', () => {
  let client: FoodStarsClient;
  let loggerErrorSpy: jest.SpyInstance;

  const httpServiceMock = {
    get: jest.fn(),
  };

  const redisClientMock = {
    isOpen: false,
    connect: jest.fn(),
    get: jest.fn(),
    set: jest.fn(),
    quit: jest.fn(),
    on: jest.fn(),
  };

  beforeEach(async () => {
    loggerErrorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    (createClient as jest.Mock).mockReturnValue(redisClientMock);
    redisClientMock.isOpen = false;
    redisClientMock.connect.mockResolvedValue(undefined);
    redisClientMock.get.mockResolvedValue(null);
    redisClientMock.set.mockResolvedValue('OK');
    redisClientMock.quit.mockResolvedValue('OK');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FoodStarsClient,
        {
          provide: HttpService,
          useValue: httpServiceMock,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: string) => {
              if (key === 'FOODSTARS_BASE_URL') {
                return 'http://foodstars-mock:4000';
              }

              if (key === 'REDIS_URL') {
                return 'redis://localhost:6379';
              }

              return defaultValue;
            }),
          },
        },
      ],
    }).compile();

    client = module.get(FoodStarsClient);
  });

  afterEach(() => {
    jest.clearAllMocks();
    loggerErrorSpy.mockRestore();
  });

  it('should return rating from foodstars service', async () => {
    httpServiceMock.get.mockReturnValue(of({ data: { rating: 4.3 } }));

    await expect(client.getRating('65f100000000000000000001')).resolves.toBe(4.3);
    expect(redisClientMock.set).toHaveBeenCalledWith(
      'foodstars:commerce:65f100000000000000000001',
      expect.stringContaining('"rating":4.3'),
    );
  });

  it('should return rating from redis cache when available', async () => {
    redisClientMock.get.mockResolvedValueOnce(JSON.stringify({ rating: 4.8, timestampMs: Date.now() }));

    await expect(client.getRating('65f100000000000000000002')).resolves.toBe(4.8);
    expect(httpServiceMock.get).not.toHaveBeenCalled();
    expect(redisClientMock.set).not.toHaveBeenCalled();
  });

  it('should throw not found when foodstars returns 404', async () => {
    const error = {
      response: { status: 404 },
      message: 'Not Found',
    } as AxiosError;

    httpServiceMock.get.mockReturnValue(throwError(() => error));

    await expect(client.getRating('65f100000000000000000099')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('should throw bad gateway when foodstars fails', async () => {
    const error = {
      response: { status: 500 },
      message: 'Service down',
    } as AxiosError;

    httpServiceMock.get.mockReturnValue(throwError(() => error));

    await expect(client.getRating('65f100000000000000000001')).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(loggerErrorSpy).toHaveBeenCalled();
  });
});
