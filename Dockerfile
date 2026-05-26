FROM node:22-slim

WORKDIR /app

# Build dependencies for better-sqlite3 and pdfkit
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

# Copy package files
COPY package.json package-lock.json* ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Data directory (will be overridden by Railway volume)
RUN mkdir -p data

# Expose port (Railway sets PORT env var automatically)
EXPOSE 3000

ENV NODE_ENV=production
ENV HOSTNAME="0.0.0.0"

# Init DB on startup, then start the server
CMD ["sh", "-c", "npx tsx scripts/init.ts && npm start"]
