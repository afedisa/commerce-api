import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PipelineStage, Types } from 'mongoose';
import { FoodStarsClient } from '../foodstars/foodstars.client';
import { FindNearbyCommercesQueryDto } from './dto/find-nearby-commerces.query.dto';
import { Commerce, CommerceDocument } from './schemas/commerce.schema';

const MAX_DISTANCE_METERS = 100_000;

export type CommerceWithRatingResponse = Record<string, unknown> & {
  rating: number;
};

@Injectable()
export class CommercesService {
  constructor(
    @InjectModel(Commerce.name) private readonly commerceModel: Model<CommerceDocument>,
    private readonly foodStarsClient: FoodStarsClient,
  ) {}

  async findNearby(query: FindNearbyCommercesQueryDto) {
    const { latitude, longitude, category, page, limit } = query;
    const skip = (page - 1) * limit;

    const geoNearQuery: { category?: string } = {};
    if (category) {
      geoNearQuery.category = category;
    }

    const pipeline: PipelineStage[] = [
      {
        $geoNear: {
          near: {
            type: 'Point',
            coordinates: [longitude, latitude],
          },
          key: 'location',
          maxDistance: MAX_DISTANCE_METERS,
          spherical: true,
          distanceField: 'distanceMeters',
          query: geoNearQuery,
        },
      },
      {
        $facet: {
          data: [
            { $skip: skip },
            { $limit: limit },
            {
              $project: {
                _id: 1,
                name: 1,
                shortDescription: 1,
                category: 1,
                location: 1,
                distanceKm: { $divide: ['$distanceMeters', 1000] },
              },
            },
          ],
          totalCount: [{ $count: 'count' }],
        },
      },
      {
        $project: {
          data: 1,
          total: {
            $ifNull: [{ $arrayElemAt: ['$totalCount.count', 0] }, 0],
          },
        },
      },
    ];

    const [result] = await this.commerceModel.aggregate<{
      data: Array<{
        _id: Types.ObjectId;
        name: string;
        shortDescription: string;
        category: string;
        location: { coordinates: [number, number] };
        distanceKm: number;
      }>;
      total: number;
    }>(pipeline);

    return {
      data: result?.data ?? [],
      meta: {
        page,
        limit,
        total: result?.total ?? 0,
      },
    };
  }

  async findById(id: string): Promise<CommerceWithRatingResponse> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Commerce not found');
    }

    const commerce = (await this.commerceModel.findById(id).lean()) as Record<string, unknown> | null;
    if (!commerce) {
      throw new NotFoundException('Commerce not found');
    }

    const rating = await this.foodStarsClient.getRating(id);

    return {
      ...commerce,
      rating,
    };
  }
}
