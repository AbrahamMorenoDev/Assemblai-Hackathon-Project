FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /app
COPY --chown=node:node package*.json ./
RUN npm ci --omit=dev
COPY --chown=node:node . .
RUN npm run build
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
