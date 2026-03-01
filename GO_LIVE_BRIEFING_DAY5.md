# Go-Live Briefing — API Endpoints & DevOps

Data: 2026-02-19
Target: passaggio da ambiente dev/staging a produzione

## 1) Executive Summary

- Codice allineato su `master` con commit diretto pubblicato.
- Hardening critico completato su CSRF, mass-assignment, error leakage, CORS production-safe e global error handler.
- Stack docker avviabile e test smoke positivi (health + enforcement CSRF).
- Restano attività pre-go-live organizzative/operative (secrets, monitoraggio, backup/restore test, runbook incidenti).

---

## 2) API Team Briefing

### 2.1 Endpoint security baseline (obbligatoria)

- Tutte le rotte mutative (`POST/PUT/PATCH/DELETE`) devono passare da:
  - `authenticateToken`
  - `csrfProtection` (eccetto endpoint pubblici specifici)
  - role middleware appropriato (`requireAdmin`, `requireAdminOrDispatcher`, etc.)
- Risposte `500` sempre con messaggio generico (`Errore interno al server`), dettagli solo nei log.
- Input allowlist per payload complessi (`bulk`, update object dinamici).

### 2.2 Endpoint review checklist (prima del release tag)

- [ ] Ogni endpoint mutativo ha CSRF attivo.
- [ ] Nessun `err.message` esposto al client.
- [ ] Nessun `include: true` su entità user-sensitive; usare `select` minimo.
- [ ] Limiti paginazione coerenti (`page`, `limit`, max cap).
- [ ] Filtri lato server (no filtering solo frontend su dataset completi).
- [ ] Contratto risposta coerente (`{ data, total, page, limit }` dove previsto).

### 2.3 Test API minimi da automatizzare in CI

- Auth login/logout + token invalid.
- CSRF matrix: no token => `403`; token valido => passa validazione business.
- RBAC matrix endpoint sensibili (admin/dispatcher/driver).
- Regression su rotte shipping/parcels/users/vehicles/doc-expiry.

---

## 3) DevOps Briefing

### 3.1 Secrets & config

- Spostare e validare tutte le credenziali in variabili ambiente (niente default weak).
- Rotazione iniziale:
  - `JWT_SECRET`
  - `POSTGRES_PASSWORD`
  - `REDIS_PASSWORD`
  - eventuali `SMTP_*` e webhook secret
- Fornire `.env` production separato da dev, con accesso limitato.

### 3.2 Docker & runtime

- Gateway: **Caddy 2** (sostituisce nginx) con build multi-stage (frontend + driver + Caddy in un solo container).
- Porta unica: **:80** (e :443 pronto per auto-HTTPS quando i domini saranno attivi).
- Frontend admin servito su `/`, Driver PWA su `/driver/`, API proxied su `/api/*`.
- Usa `docker compose` (Compose v2 plugin).
- Procedura raccomandata deploy:
  1. Creare tarball locale ed inviare via SCP alla VM
  2. `docker compose down --remove-orphans`
  3. Estrarre codice (preservando `.env`)
  4. `docker compose build --no-cache`
  5. `docker compose up -d`
  6. Smoke test: `curl http://localhost/api/auth/csrf-token`
- Caddy gestirà automaticamente i certificati Let's Encrypt quando i DNS punteranno alla VM.

### 3.3 Observability & operations

- Log centralizzati (backend structured logs già presenti): aggancio a stack log (Loki/ELK/Cloud provider).
- Alerting minimo:
  - healthcheck API failed
  - picchi `5xx`
  - saturazione DB connessioni
  - memory growth processi API
- Definire SLO iniziali:
  - uptime API
  - p95 latenza endpoint principali
  - errore rate < soglia concordata

### 3.4 Database reliability

- Backup automatico giornaliero + retention + test restore mensile (obbligatorio).
- Verifica migrazioni in staging prima del deploy prod.
- Lock operativo: no migration manuale direttamente in produzione.

---

## 4) Cleanup residui codice (fatto oggi)

- Rimossi debug log rumorosi in pagine frontend critiche (`Dashboard`, `Routes`, `EmployeeDetail`, `VehicleDetail`).
- Corretto carattere rotto nell’icona menu Home (`Rotte`).
- Corretto lifecycle listener in app bootstrap (`add/removeEventListener` con handler stabile).
- Rimosso fallback `console.log` da servizio email backend (solo logger strutturato).

---

## 5) Piano go-live consigliato (T-7 → T+1)

### T-7 / T-5

- Freeze schema API (breaking changes vietate).
- Chiudere issue high/critical aperte in security tab.
- Completare runbook on-call (incident, rollback, restore DB).

### T-4 / T-2

- Staging full rehearsal con dati realistici.
- Test carico base e smoke E2E su flussi core.
- Validazione backup/restore su ambiente test.

### T-1

- Release candidate tag + changelog finale.
- Checklist finale: secrets, CORS, rate-limit, monitoring, Caddy gateway.

### T0

- Deploy finestra controllata.
- Smoke test post deploy: auth, CSRF, CRUD core, websocket, tracking pubblico.
- Monitoraggio stretto 2-4 ore.

### T+1

- Post-release review (error budget, issue emerse, hotfix backlog).

---

## 6) Ownership proposta

- API Lead: endpoint contract, RBAC, CSRF compliance, regression tests.
- DevOps Lead: deploy pipeline, secrets, monitoring, backup/restore.
- QA: smoke/E2E suite e validazione pre/post release.
- PM/Tech Lead: freeze scope e go/no-go decisione finale.
