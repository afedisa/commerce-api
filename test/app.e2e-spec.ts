import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Commerce } from '../src/commerces/schemas/commerce.schema';
import { FoodStarsClient } from '../src/foodstars/foodstars.client';

describe('Commerces API (e2e)', () => {
  let app: INestApplication | undefined;
  let mongoServer: MongoMemoryServer | undefined;
  let commerceModel: Model<Commerce>;

  const ids = {
    cafeCentro: new Types.ObjectId('65f100000000000000000001'),
    shoppingGranVia: new Types.ObjectId('65f100000000000000000002'),
    pubNoche: new Types.ObjectId('65f100000000000000000003'),
  };

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create({
      instance: {
        launchTimeout: 30_000,
      },
    });
    process.env.MONGODB_URI = mongoServer.getUri();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(FoodStarsClient)
      .useValue({
        getRating: jest.fn().mockResolvedValue(4.5),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();

    commerceModel = moduleFixture.get<Model<Commerce>>(getModelToken(Commerce.name));

    await commerceModel.insertMany([
      {
        _id: ids.cafeCentro,
        name: 'Madrid Centro Café',
        shortDescription: 'Especialidad en café de origen y brunch.',
        category: 'CAFE',
        location: { type: 'Point', coordinates: [-3.7038, 40.4168] },
      },
      {
        _id: ids.shoppingGranVia,
        name: 'Gran Vía Shopping',
        shortDescription: 'Tienda de moda urbana y accesorios.',
        category: 'SHOPPING',
        location: { type: 'Point', coordinates: [-3.7058, 40.4203] },
      },
      {
        _id: ids.pubNoche,
        name: 'La Noche Pub',
        shortDescription: 'Pub con música en directo y cócteles.',
        category: 'PUB',
        location: { type: 'Point', coordinates: [-3.6982, 40.4145] },
      },
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();

    if (mongoServer) {
      await mongoServer.stop();
    }

    if (app) {
      await app.close();
    }
  });

  it('GET / returns commerces ordered by distance and paginated', async () => {
    const response = await request(app.getHttpServer())
      .get('/')
      .query({ latitude: 40.4168, longitude: -3.7038, page: 1, limit: 2 })
      .expect(200);

    expect(response.body.meta).toEqual({
      page: 1,
      limit: 2,
      total: 3,
    });
    expect(response.body.data).toHaveLength(2);
    expect(response.body.data[0].name).toBe('Madrid Centro Café');
    expect(response.body.data[0].distanceKm).toBeDefined();
  });

  it('GET / filters by category', async () => {
    const response = await request(app.getHttpServer())
      .get('/')
      .query({ latitude: 40.4168, longitude: -3.7038, category: 'PUB', page: 1, limit: 10 })
      .expect(200);

    expect(response.body.meta.total).toBe(1);
    expect(response.body.data[0].category).toBe('PUB');
  });

  it('GET /:id returns commerce with foodstars rating', async () => {
    const response = await request(app.getHttpServer())
      .get(`/${ids.cafeCentro.toHexString()}`)
      .expect(200);

    expect(response.body.name).toBe('Madrid Centro Café');
    expect(response.body.rating).toBe(4.5);
  });

  it('GET / validates required params', async () => {
    await request(app.getHttpServer()).get('/').query({ page: 1, limit: 10 }).expect(400);
  });
});
