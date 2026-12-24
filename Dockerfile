FROM node:22-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build:web

ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

CMD ["node", "admin-server/server.mjs"]
