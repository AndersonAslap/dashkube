# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- runtime ----
FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/40-dashkube-config.sh /docker-entrypoint.d/40-dashkube-config.sh
RUN chmod +x /docker-entrypoint.d/40-dashkube-config.sh
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
