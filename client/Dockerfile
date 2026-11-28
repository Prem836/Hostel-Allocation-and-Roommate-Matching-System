FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
COPY client/package*.json ./client/
RUN npm ci --workspace=client

COPY client ./client
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN npm --workspace=client run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
COPY client/package*.json ./client/
RUN npm ci --omit=dev --workspace=client

COPY --from=builder /app/client/.next ./client/.next
COPY --from=builder /app/client/public ./client/public

EXPOSE 3000
CMD ["npm", "--workspace=client", "run", "start"]
