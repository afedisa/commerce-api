FROM node:24-alpine

WORKDIR /app

RUN npm init -y >/dev/null 2>&1 && npm install express@4 redis@4 --no-audit --no-fund

COPY foodstars-mock/server.js ./foodstars-mock/server.js
COPY data ./data

EXPOSE 4000

CMD ["node", "foodstars-mock/server.js"]
