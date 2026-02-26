const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { createClient } = require('redis');

const app = express();
const port = process.env.FOODSTARS_PORT || 4000;
const redisUrl = process.env.FOODSTARS_REDIS_URL || 'redis://localhost:6379';

const redisClient = createClient({
  url: redisUrl,
});

redisClient.on('error', (error) => {
  console.error('Redis client error', error);
});

const dataPath = path.join(__dirname, '..', 'data', 'commerces.seed.json');
const records = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
const ratingsById = new Map(records.map((record) => [record._id, record.rating]));

app.get('/foodstars/:id/rating', (req, res) => {
  const rating = ratingsById.get(req.params.id);

  if (rating === undefined) {
    return res.status(404).json({ message: 'Rating not found' });
  }

  return res.status(200).json({ rating });
});

app.post('/foodstars/cache/seed', async (_req, res) => {
  try {
    const timestampMs = Date.now();
    const seedRecords = records.slice(1);

    const pipeline = redisClient.multi();

    for (const record of seedRecords) {
      const cacheKey = `foodstars:commerce:${record._id}`;
      const cacheValue = JSON.stringify({
        ...record,
        timestampMs,
      });

      pipeline.set(cacheKey, cacheValue);
    }

    await pipeline.exec();

    return res.status(200).json({
      upserted: seedRecords.length,
      timestampMs,
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Error writing records to Redis cache',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

async function bootstrap() {
  await redisClient.connect();

  app.listen(port, () => {
    console.log(`FoodStars mock running on port ${port}`);
  });
}

bootstrap().catch((error) => {
  console.error('Failed to start FoodStars mock', error);
  process.exit(1);
});
