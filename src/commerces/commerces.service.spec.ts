import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { CommercesService } from './commerces.service';
import { Commerce } from './schemas/commerce.schema';
import { FoodStarsClient } from '../foodstars/foodstars.client';

describe('CommercesService', () => {
  let service: CommercesService;

  const commerceModelMock = {
    aggregate: jest.fn(),
    findById: jest.fn(),
  };

  const foodStarsClientMock = {
    getRating: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommercesService,
        {
          provide: getModelToken(Commerce.name),
          useValue: commerceModelMock,
        },
        {
          provide: FoodStarsClient,
          useValue: foodStarsClientMock,
        },
      ],
    }).compile();

    service = module.get(CommercesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should return paginated nearby commerces', async () => {
    commerceModelMock.aggregate.mockResolvedValue([
      {
        data: [
          {
            _id: new Types.ObjectId('65f100000000000000000001'),
            name: 'Madrid Centro Café',
            shortDescription: 'Especialidad en café',
            category: 'CAFE',
            location: { coordinates: [-3.7038, 40.4168] },
            distanceKm: 0,
          },
        ],
        total: 1,
      },
    ]);

    const result = await service.findNearby({
      latitude: 40.4168,
      longitude: -3.7038,
      page: 1,
      limit: 10,
    });

    expect(commerceModelMock.aggregate).toHaveBeenCalledTimes(1);
    expect(result.meta).toEqual({ page: 1, limit: 10, total: 1 });
    expect(result.data).toHaveLength(1);
  });

  it('should build geo pipeline with category and correct pagination', async () => {
    commerceModelMock.aggregate.mockResolvedValue([{ data: [], total: 0 }]);

    await service.findNearby({
      latitude: 40.5,
      longitude: -3.7,
      category: 'CAFE',
      page: 3,
      limit: 5,
    });

    const pipeline = commerceModelMock.aggregate.mock.calls[0][0];
    const geoNearStage = pipeline[0].$geoNear;
    const facetStage = pipeline[1].$facet;

    expect(geoNearStage.near.coordinates).toEqual([-3.7, 40.5]);
    expect(geoNearStage.maxDistance).toBe(100_000);
    expect(geoNearStage.query).toEqual({ category: 'CAFE' });
    expect(facetStage.data[0]).toEqual({ $skip: 10 });
    expect(facetStage.data[1]).toEqual({ $limit: 5 });
  });

  it('should return commerce details with rating', async () => {
    const leanMock = jest.fn().mockResolvedValue({
      _id: new Types.ObjectId('65f100000000000000000001'),
      name: 'Madrid Centro Café',
    });

    commerceModelMock.findById.mockReturnValue({
      lean: leanMock,
    });
    foodStarsClientMock.getRating.mockResolvedValue(4.6);

    const result = await service.findById('65f100000000000000000001');

    expect(commerceModelMock.findById).toHaveBeenCalledWith('65f100000000000000000001');
    expect(leanMock).toHaveBeenCalledTimes(1);
    expect(foodStarsClientMock.getRating).toHaveBeenCalledWith('65f100000000000000000001');
    expect(result).toEqual(
      expect.objectContaining({
        rating: 4.6,
      }),
    );
  });

  it('should throw not found for missing commerce', async () => {
    commerceModelMock.findById.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });

    await expect(service.findById('65f100000000000000000001')).rejects.toBeInstanceOf(NotFoundException);
    expect(foodStarsClientMock.getRating).not.toHaveBeenCalled();
  });

  it('should throw not found for invalid object id', async () => {
    await expect(service.findById('invalid-id')).rejects.toBeInstanceOf(NotFoundException);
  });
});
