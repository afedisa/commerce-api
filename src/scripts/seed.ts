import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import mongoose, { Types } from 'mongoose';
import { CommerceCategory } from '../commerces/schemas/commerce.schema';

interface SeedRecord {
  _id: string;
  name: string;
  shortDescription: string;
  category: CommerceCategory;
  latitude: number;
  longitude: number;
  rating: number;
}

async function connectWithRetry(uri: string, retries = 20, delayMs = 1500) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await mongoose.connect(uri);
      return;
    } catch (error) {
      if (attempt === retries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

async function runSeed() {
  const uri = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/commerce-api';
  await connectWithRetry(uri);

  const filePath = join(process.cwd(), 'data', 'commerces.seed.json');
  const raw = readFileSync(filePath, 'utf-8');
  const entries = JSON.parse(raw) as SeedRecord[];

  const collection = mongoose.connection.collection('commerces');

  const documents = entries.map((entry) => ({
    _id: new Types.ObjectId(entry._id),
    name: entry.name,
    shortDescription: entry.shortDescription,
    category: entry.category,
    location: {
      type: 'Point',
      coordinates: [entry.longitude, entry.latitude],
    },
  }));

  await collection.deleteMany({});
  await collection.insertMany(documents);

  await mongoose.connection.close();
  console.log(`Seed completed: ${documents.length} commerces inserted.`);
}

runSeed().catch(async (error) => {
  console.error('Seed failed', error);
  await mongoose.connection.close();
  process.exit(1);
});
