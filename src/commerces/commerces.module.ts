import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HttpModule } from '@nestjs/axios';
import { CommercesController } from './commerces.controller';
import { CommercesService } from './commerces.service';
import { Commerce, CommerceSchema } from './schemas/commerce.schema';
import { FoodStarsClient } from '../foodstars/foodstars.client';

@Module({
  imports: [
    HttpModule,
    MongooseModule.forFeature([{ name: Commerce.name, schema: CommerceSchema }]),
  ],
  controllers: [CommercesController],
  providers: [CommercesService, FoodStarsClient],
})
export class CommercesModule {}
