FROM node:18-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends xvfb xauth libgtk-3-0 libnss3 libasound2 libgbm1 libxss1 libxtst6 libatk-bridge2.0-0 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxrandr2 libcups2 libpango-1.0-0 ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /repro
COPY package.json .
RUN npm install --no-audit --no-fund
COPY index.html main.js ./
ENTRYPOINT ["xvfb-run","-a","-s","-screen 0 1920x1080x24","./node_modules/electron/dist/electron","--no-sandbox","--user-data-dir=/profile","."]
