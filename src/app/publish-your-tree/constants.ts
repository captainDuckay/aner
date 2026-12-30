export const cloudflareUrl = 'https://dash.cloudflare.com/?to=/:account/workers-and-pages';
export const searchConsoleUrl = 'https://search.google.com/search-console/about';
export const composeFile = `services:
  family:
    image: ghcr.io/captainduckay/aner-viewer
    restart: unless-stopped
    ports:
      - "8080:8080"
    volumes:
      - ./family.zip:/family.zip:ro
    environment:
      SITE_URL: https://family.example.com
`;
