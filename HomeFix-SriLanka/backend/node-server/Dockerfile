FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node src ./src
COPY --chown=node:node openapi.json README.md ./
RUN mkdir -p /app/private-uploads && chown node:node /app/private-uploads

USER node
EXPOSE 8081
CMD ["node", "src/server.js"]
