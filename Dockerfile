# One container for the whole app: the API (Express) serves the built
# website (React) from the same address. Used by Railway, Render, Fly.io …
# The database is a separate MySQL service; see DEPLOY.md.

# 1. Build the website
FROM node:22-slim AS client
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
# Leave VITE_API_URL empty: the website calls /api on its own address.
ARG VITE_STUDENT_EMAIL_DOMAIN=student.iict.edu
ENV VITE_STUDENT_EMAIL_DOMAIN=$VITE_STUDENT_EMAIL_DOMAIN
RUN npm run build

# 2. The API, with the website inside
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server/ ./
COPY --from=client /app/client/dist /app/client/dist
# Uploaded files and routine PDFs. Mount a persistent volume here
# (/app/server/uploads) or they are lost on every redeploy.
RUN mkdir -p /app/server/uploads
EXPOSE 4000
CMD ["node", "src/server.js"]
