Production checklist and hardening notes

- Secrets: do not commit `.env`; use a secrets manager (Vault, AWS Secrets Manager) or Docker Secrets for production.
- JWT secret: manage `JWT_SECRET` via external secrets, not in source or compose files.
- DB backups & migrations: automate backups and avoid destructive seeding in production.
- Non-root: containers should run as non-root (see `auth-api/Dockerfile`).
- Healthchecks & restart policies: added to `docker-compose.yml` for `auth_api`, `frontend`, and `db`.
- Persistence: mounted `uploads` volume and DB volume.
- HTTPS / reverse proxy: serve frontend/API behind a TLS-enabled reverse-proxy or load-balancer.
- CI/CD: build images, run tests, publish to a private registry, and deploy via orchestrator (Kubernetes, ECS).
- Observability: add centralized logging (ELK/Prometheus+Grafana) and error reporting.
- Security: add rate-limiting, CSP headers, input validation, and enforce strong passwords and MFA for admin accounts.
