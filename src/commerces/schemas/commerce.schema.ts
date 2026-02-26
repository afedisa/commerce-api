import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CommerceDocument = HydratedDocument<Commerce>;

export enum CommerceCategory {
  SHOPPING = 'SHOPPING',
  CAFE = 'CAFE',
  PUB = 'PUB',
}

@Schema({ timestamps: true })
export class Commerce {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  shortDescription: string;

  @Prop({ required: true, enum: CommerceCategory })
  category: CommerceCategory;

  @Prop({
    type: {
      type: String,
      enum: ['Point'],
      required: true,
    },
    coordinates: {
      type: [Number],
      required: true,
    },
  })
  location: {
    type: 'Point';
    coordinates: [number, number];
  };
}

export const CommerceSchema = SchemaFactory.createForClass(Commerce);

CommerceSchema.index({ location: '2dsphere' });
