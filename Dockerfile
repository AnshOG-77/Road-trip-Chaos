FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY client ./client
COPY shared ./shared

RUN npm run build


FROM node:22-bookworm-slim AS production

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./

RUN npm install --omit=dev \
    && npm cache clean --force

COPY server ./server
COPY shared ./shared

COPY --from=build /app/client/dist ./client/dist

USER node

EXPOSE 3000

CMD ["node", "server/index.js"]
