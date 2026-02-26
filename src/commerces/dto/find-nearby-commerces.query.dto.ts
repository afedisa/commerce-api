import { Transform } from 'class-transformer';
import { IsEnum, IsLatitude, IsLongitude, IsOptional, Max, Min } from 'class-validator';
import { CommerceCategory } from '../schemas/commerce.schema';

export class FindNearbyCommercesQueryDto {
  @IsLatitude()
  latitude: number;

  @IsLongitude()
  longitude: number;

  @IsOptional()
  @IsEnum(CommerceCategory)
  category?: CommerceCategory;

  @IsOptional()
  @Transform(({ value }) => Number(value ?? 1))
  @Min(1)
  page = 1;

  @IsOptional()
  @Transform(({ value }) => Number(value ?? 10))
  @Min(1)
  @Max(100)
  limit = 10;
}
