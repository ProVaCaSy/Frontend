# Build
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Auslieferung mit nginx
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# Skript erzeugt beim Start die config.js mit den Adressen (siehe docker/40-app-config.sh)
COPY --chmod=755 docker/40-app-config.sh /docker-entrypoint.d/40-app-config.sh
EXPOSE 80
