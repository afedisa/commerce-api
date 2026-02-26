# Commerce API (NestJS + MongoDB + Jest)

API de comercios con búsqueda geoespacial y rating externo de FoodStars.

## Stack

- NestJS
- MongoDB (Mongoose)
- Redis
- Jest (unit + e2e)
- Docker Compose (`compose.yaml`, formato moderno sin `version`)

## Requisitos funcionales implementados

- `GET /?latitude&longitude&category&page&limit`
  - Devuelve comercios a <= 100km de las coordenadas dadas.
  - Ordenados por distancia creciente.
  - `category` opcional (`SHOPPING`, `CAFE`, `PUB`).
  - Consulta de MongoDB paginada (`page` y `limit`, con defaults).
- `GET /:id`
  - Devuelve datos del comercio + rating en FoodStars.

## Seed y datos compartidos

- Datos seed en `data/commerces.seed.json`.
- El mock de FoodStars usa **el mismo JSON** para servir ratings.
- Script seed: `npm run seed`.

## Arranque con Docker

```bash
docker compose -f compose.yaml up --build
```

Servicios:

- API: `http://localhost:3000`
- FoodStars mock: `http://localhost:4000`
- MongoDB: `mongodb://localhost:27017`
- Redis: `redis://localhost:6379`

El contenedor de API ejecuta seed al iniciar (`npm run seed`) y luego levanta la app.

## Desarrollo local

```bash
npm install
npm run dev:local
```

Este comando:

- levanta `mongo` y `redis` en Docker,
- espera a que esté healthy,
- ejecuta el seed,
- levanta `foodstars-mock` en local con watch,
- levanta la API Nest en local con watch.

## Cache en Redis (FoodStars mock)

Endpoint nuevo:

```bash
POST /foodstars/cache/seed
```

Comportamiento:

- toma los registros de `data/commerces.seed.json`,
- excluye el primero (`_id: 65f100000000000000000001`),
- añade `timestampMs` con el momento actual,
- hace upsert en Redis (si existe la clave, se sobrescribe).

## Cache en Redis (API)

`FoodStarsClient` aplica estrategia **cache-first + write-through**:

- primero intenta leer `foodstars:commerce:{id}` en Redis,
- si no existe, consulta `GET /foodstars/:id/rating`,
- tras obtener el rating por HTTP, lo guarda en Redis con `timestampMs` para futuras lecturas.

Si quieres levantar el mock localmente:

```bash
npm run start:mock
```

## Tests

```bash
npm test
npm run test:e2e
```

Incluye:

- Unit tests para `CommercesService`.
- Unit tests para `FoodStarsClient`.
- E2E para endpoints principales con Mongo en memoria.
