FROM node:22-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY src ./src

ENV PORT=8081
EXPOSE 8081
CMD ["npm", "start"]
