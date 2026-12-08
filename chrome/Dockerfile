FROM node:18-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends xvfb xauth wget ca-certificates \
 && wget -q -O /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb \
 && apt-get install -y --no-install-recommends /tmp/chrome.deb && rm /tmp/chrome.deb && rm -rf /var/lib/apt/lists/*
WORKDIR /repro
COPY chrome/package.json .
RUN npm install --no-audit --no-fund
COPY index.html chrome/chrome.js chrome/ump.js ./
ENTRYPOINT ["xvfb-run","-a","-s","-screen 0 1920x1080x24","node","chrome.js"]
