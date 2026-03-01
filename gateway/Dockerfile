# ── Caddy gateway (puro reverse proxy) ──
FROM caddy:2-alpine

COPY gateway/Caddyfile /etc/caddy/Caddyfile

EXPOSE 80 443

CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
