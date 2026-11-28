FROM node:20-alpine AS builder
WORKDIR /app

# Copy root workspace and server manifests
COPY package*.json ./
COPY server/package*.json ./server/

# Install dependencies
RUN npm ci --workspace=server

# Copy server source code and compile TypeScript
COPY server ./server
RUN npm --workspace=server run build

# Runner stage
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
COPY server/package*.json ./server/
RUN npm ci --omit=dev --workspace=server

COPY --from=builder /app/server/dist ./server/dist

EXPOSE 5000
CMD ["npm", "--workspace=server", "run", "start"]
