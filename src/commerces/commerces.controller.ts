import { Controller, Get, Param, Query } from '@nestjs/common';
import { CommerceWithRatingResponse, CommercesService } from './commerces.service';
import { FindNearbyCommercesQueryDto } from './dto/find-nearby-commerces.query.dto';

@Controller()
export class CommercesController {
  constructor(private readonly commercesService: CommercesService) {}

  @Get()
  findNearby(@Query() query: FindNearbyCommercesQueryDto) {
    return this.commercesService.findNearby(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<CommerceWithRatingResponse> {
    return this.commercesService.findById(id);
  }
}
