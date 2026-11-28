FROM nginx:alpine-slim
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/nginx.conf
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY dist /usr/share/nginx/html
# COPY übernimmt die Dateirechte des Build-Rechners; nginx muss lesen können
RUN chmod -R a+rX /usr/share/nginx/html
