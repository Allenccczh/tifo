# Stage 1: Build
ARG NODE_VERSION=24.19.0
FROM node:${NODE_VERSION}-alpine AS build

ARG NPM_REGISTRY=https://packagefeedproxy.microsoft.io/npm/
RUN npm config set registry "$NPM_REGISTRY" \
    && npm install --global pnpm@10.34.5

WORKDIR /app

# Install dependencies (cached layer)
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Copy source and Prisma schema
COPY prisma ./prisma
COPY src ./src
COPY public ./public
COPY tsconfig.json tsconfig.build.json nest-cli.json ./

# Stage shared version-stamp script at /scripts so `node ../scripts/generate-version.js`
# (invoked by `pnpm run prebuild` from /app) resolves correctly inside the container.
COPY .deploy-scripts /scripts

# Generate Prisma client and build
RUN pnpm run db:generate
RUN pnpm run build

# Stage 2: Production
FROM node:${NODE_VERSION}-alpine AS production

WORKDIR /app

# Corepack is bundled in the Node image but unused by the runtime entrypoint.
RUN rm -rf /usr/local/lib/node_modules/corepack \
    /usr/local/bin/corepack \
    /usr/local/bin/pnpm \
    /usr/local/bin/pnpx \
    /usr/local/bin/yarn \
    /usr/local/bin/yarnpkg

# Copy built artifacts and full node_modules (includes prisma CLI for migrations)
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/public ./public

# Create uploads directory
RUN mkdir -p runtime/uploads

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node", "dist/src/main"]
