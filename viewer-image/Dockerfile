FROM nginxinc/nginx-unprivileged:stable-alpine

USER root
RUN apk add --no-cache curl jq
COPY viewer-image/site.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 viewer-image/prepare.sh /docker-entrypoint.d/50-prepare.sh
COPY dist/aner/browser/viewer /viewer
COPY dist/aner/browser/map /viewer/map
COPY dist/aner/browser/history /viewer/history
COPY dist/aner/browser/scenes /viewer/scenes
COPY viewer-image/people.css /viewer/people.css
RUN cp /viewer/media/familjen-grotesk-latin-wght-normal-*.woff2 /viewer/family.woff2
USER nginx

EXPOSE 8080
LABEL org.opencontainers.image.source=https://github.com/captainDuckay/aner \
      org.opencontainers.image.description="A website for a family tree published with aner.app" \
      org.opencontainers.image.licenses=MIT
