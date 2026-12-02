# HD Junior — image aplikasi (Node.js 22, non-root)
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY server/package.json ./
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY server/src ./src
COPY server/shared ./shared
COPY server/sql ./sql
COPY server/public ./public
RUN mkdir -p /data/uploads && chown -R node:node /data
USER node
EXPOSE 3300
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:3300/api/health || exit 1
CMD ["node", "src/server.js"]
