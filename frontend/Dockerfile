# Estágio 1: compila o React com Vite
FROM node:22-alpine AS build
WORKDIR /app

# Copia só os manifestos primeiro, pra aproveitar o cache de dependências
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/package.json
RUN npm ci

COPY frontend frontend
ARG VITE_API_URL=http://localhost:8081
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Estágio 2: serve os arquivos estáticos com Nginx
FROM nginx:1.27-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80