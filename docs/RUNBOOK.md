# Logsy — Runbook Operativo

> Documento vivente unico — aggiornare ad ogni modifica infrastrutturale o funzionale.
> Ultimo aggiornamento: 2026-03-05 • Schema v3.0 • Seed v3.0 • Gateway: Caddy 2

---

## Indice

1. [Architettura](#1-architettura)
2. [Server](#2-server)
3. [Connessione SSH](#3-connessione-ssh)
4. [Porte esposte](#4-porte-esposte-azure-nsg)
5. [Variabili d'ambiente](#5-variabili-dambiente-env)
6. [Comandi operativi](#6-comandi-operativi)
7. [CI/CD — GitHub Actions](#7-cicd--github-actions)
8. [Database — Schema & Modelli](#8-database--schema--modelli)
9. [API Endpoints](#9-api-endpoints)
10. [Utenti di test](#10-utenti-di-test-dal-seed)
11. [Scheduler & Servizi backend](#11-scheduler--servizi-backend-node-cron)
12. [Frontend — Pagine e componenti](#12-frontend--pagine-e-componenti)
13. [Troubleshooting](#13-troubleshooting)
14. [Sicurezza — Checklist](#14-sicurezza--checklist)
15. [Note di deploy](#15-note-di-deploy)

---

## 1. Architettura

```
Internet
   │
   └── :80/:443 ──→ [Caddy Gateway]
                     ├── /           ──→ Frontend SPA (/srv/frontend)
                     ├── /driver/*   ──→ Driver PWA  (/srv/driver)
                     ├── /api/*      ──→ auth_api:3000 (reverse proxy)
                     ├── /socket.io/*──→ auth_api:3000 (WebSocket)
                     └── /uploads/*  ──→ auth_api:3000 (file upload)

Docker internal network:
   ├── auth_api     (Node.js 20 :3000)  ← NON esposta pubblicamente
   ├── db           (PostgreSQL :5432)   ← solo interno
   └── redis        (Redis :6379)        ← solo interno
```

Il gateway Caddy serve entrambi i frontend come file statici (build multi-stage).
Caddy fornirà auto-HTTPS con Let's Encrypt quando i domini saranno configurati.

## 2. Server

| Parametro | Valore |
|---|---|
| Provider | Azure VM |
| IP pubblico | `4.180.2.156` |
| OS | Ubuntu 24.04 LTS |
| User | `vanilla` |
| Chiave SSH | `myVm_key.pem` |
| Progetto path | `/home/vanilla/logsy` |
| Backups path | `/home/vanilla/backups` |

## 3. Connessione SSH

```bash
ssh -i myVm_key.pem vanilla@4.180.2.156
```

## 4. Porte esposte (Azure NSG)

| Porta | Servizio | Pubblico |
|---|---|---|
| 22 | SSH | ✅ |
| 80 | Caddy Gateway (frontend + driver + API proxy) | ✅ |
| 443 | Caddy Gateway (HTTPS, pronto per auto-HTTPS) | ✅ |
| 3000 | Auth API | ❌ (solo interno Docker) |
| 5432 | PostgreSQL | ❌ |
| 6379 | Redis | ❌ |
| 8081 | Adminer | ❌ (profilo dev, solo localhost) |

## 5. Variabili d'ambiente (.env)

File: `/home/vanilla/logsy/.env` (NON committato — è in `.gitignore`)

| Variabile | Descrizione | Come generarla |
|---|---|---|
| `POSTGRES_USER` | Utente DB | fisso: `logistics_user` |
| `POSTGRES_PASSWORD` | Password DB | `openssl rand -hex 24` |
| `POSTGRES_DB` | Nome DB | fisso: `logistics` |
| `JWT_SECRET` | Secret per JWT | `openssl rand -hex 32` |
| `REDIS_PASSWORD` | Password Redis | `openssl rand -hex 16` |
| `FRONTEND_URL` | URL frontend (per CORS) | `http://<IP>` |
| `DRIVER_MOBILE_URL` | URL driver app (per CORS) | `http://<IP>/driver` |
| `APP_URL` | URL app | `http://<IP>` |
| `RUN_SEED` | Esegui seed al boot | `true` solo al primo avvio |
| `NODE_ENV` | Ambiente | `production` |

## 6. Comandi operativi

### Status
```bash
cd /home/vanilla/logsy
docker compose ps                        # stato container
docker compose logs -f auth_api          # log API in tempo reale
docker compose logs -f gateway           # log Caddy gateway
docker compose logs --tail=100 auth_api  # ultime 100 righe
curl -s http://localhost/api/auth/csrf-token  # health check API
curl -s -o /dev/null -w '%{http_code}' http://localhost/          # health check frontend
curl -s -o /dev/null -w '%{http_code}' http://localhost/driver/   # health check driver
```

### Restart
```bash
docker compose restart              # restart senza rebuild
docker compose up -d --force-recreate  # recreate container
```

### Aggiornamento codice (manuale — SCP)
```bash
# Dal laptop (WSL)
cd /home/vanilla/laboratorio/target/logsy
tar czf /tmp/logsy-deploy.tar.gz \
  --exclude=node_modules --exclude=.git --exclude=uploads/employees \
  docker-compose.yml auth-api/ mini-logistics-app/ driver-mobile/ gateway/
scp -i ~/laboratorio/myVm_key.pem /tmp/logsy-deploy.tar.gz vanilla@4.180.2.156:/tmp/

# Sulla VM
ssh -i ~/laboratorio/myVm_key.pem vanilla@4.180.2.156
cd /home/vanilla/logsy
docker compose down --remove-orphans
find . -maxdepth 1 ! -name '.env' ! -name '.git' ! -name '.' -exec rm -rf {} +
tar xzf /tmp/logsy-deploy.tar.gz
docker compose build --no-cache
docker compose up -d
docker image prune -f
```

### Aggiornamento codice (CI/CD)
Push su `master` → GitHub Actions esegue automaticamente:
1. Lint & Build check (tutti e 3 i servizi)
2. Docker build test
3. Deploy via SSH sulla VM

### Backup database
```bash
# Manuale
docker exec logsy_db pg_dump -U logistics_user logistics > backup.sql

# Compresso
docker exec logsy_db pg_dump -U logistics_user logistics | gzip > backup_$(date +%Y%m%d).sql.gz

# Automatico: cron ogni notte alle 3:00 (già configurato)
# Retention: 7 giorni, poi eliminati automaticamente
# Path: /home/vanilla/backups/
crontab -l  # per verificare
```

### Restore database
```bash
# Da file .sql
cat backup.sql | docker exec -i logsy_db psql -U logistics_user logistics

# Da file .gz
zcat backup_20260220.sql.gz | docker exec -i logsy_db psql -U logistics_user logistics
```

### Reset completo (ATTENZIONE: cancella tutti i dati)
```bash
cd /home/vanilla/logsy
docker compose down -v              # ferma tutto e cancella volumi
sed -i 's/RUN_SEED=false/RUN_SEED=true/' .env  # riabilita seed
docker compose up -d                # riavvia con seed
# Attendi ~20s per il seed
docker logs -f logsy_api            # verifica "Seeding completato"
sed -i 's/RUN_SEED=true/RUN_SEED=false/' .env  # ri-disabilita seed
```

### Shell nei container
```bash
docker exec -it logsy_api sh        # shell nel backend
docker exec -it logsy_db psql -U logistics_user logistics  # SQL diretto
docker exec logsy_redis redis-cli -a $(grep REDIS_PASSWORD .env | cut -d= -f2) PING  # test Redis
```

### Pulizia disco
```bash
docker system prune -a --volumes    # ⚠️ AGGRESSIVO — rimuove tutto il non-usato
docker image prune -f               # solo immagini dangling (sicuro)
```

## 7. CI/CD — GitHub Actions

### File
`.github/workflows/deploy.yml`

### Secrets da configurare su GitHub
`Settings → Secrets and variables → Actions → New repository secret`

| Secret | Valore |
|---|---|
| `VM_HOST` | `4.180.2.156` |
| `VM_USER` | `vanilla` |
| `VM_SSH_KEY` | Contenuto di `myVm_key.pem` (tutta la chiave privata) |

### Come funziona
```
Push su master
    │
    ├── [build-check] Lint + Build di tutti i servizi (parallelo)
    │
    ├── [docker-build] Verifica che le immagini Docker si buildino
    │
    └── [deploy] SSH → git pull → docker compose build → up → health check
```

### Pull Request
Su PR verso `master` esegue solo `build-check` (niente deploy).

## 8. Database — Schema & Modelli

### Modelli principali

| Modello | Descrizione | Campi chiave aggiunti (v3.0) |
|---|---|---|
| `User` (Employee) | Dipendenti e utenti di sistema | fiscalCode, birthDate, birthPlace, nationality, address/city/province/zip, hireDate, endDate, badgeNumber, department, position, workSchedule, licenseType/Number/Expiry, emergencyContact/Phone |
| `Vehicle` | Flotta veicoli | vehicleType (enum), brand, vin, fuelType (enum), engineDisplacement, horsePower, maxPayload, cargoVolume, insurance*, revision*, GPS, QR, color, purchase*, leasing*, taxPaidUntil |
| `Parcel` | Spedizioni e pacchi | status include `ARCHIVED` |
| `Notification` | Notifiche sistema | ruleId, actionUrl, actionLabel, dismissed |
| `AuditLog` | Log di audit | severity, expiresAt, exported |
| `EmployeeContract` | Contratti dipendenti | contractType (enum), startDate, endDate, level, ral, active |
| `NotificationRule` | Regole notifiche automatiche | trigger (enum), config (JSON), enabled |
| `ArchivedParcel` | Archivio spedizioni chiuse | copia completa dei dati pacco + archivedAt, archivedBy |
| `ReportBackup` | Backup report aggregati | type (daily/weekly/monthly), period, data (JSON) |

### Enums

| Enum | Valori |
|---|---|
| `VehicleType` | FURGONE, AUTOCARRO, MOTRICE, RIMORCHIO, AUTO, ALTRO |
| `FuelType` | DIESEL, BENZINA, GPL, METANO, ELETTRICO, IBRIDO |
| `ContractType` | INDETERMINATO, DETERMINATO, APPRENDISTATO, SOMMINISTRAZIONE, STAGE |
| `NotificationRuleTrigger` | LICENSE_EXPIRY, INSURANCE_EXPIRY, REVISION_EXPIRY, MAINTENANCE_DUE, DOCUMENT_EXPIRY, CONTRACT_EXPIRY |

### Migrazioni

```bash
# Le migrazioni sono nella directory auth-api/prisma/migrations/
# Applicate con IF NOT EXISTS per idempotenza

# Per applicare manualmente una migrazione SQL:
docker exec -i logsy_db psql -U logistics_user logistics < migration.sql

# Per rigenerare il client Prisma dopo modifiche allo schema:
docker exec logsy_api npx prisma generate
```

---

## 9. API Endpoints

Base URL: `http://<IP>/api`

Tutti gli endpoint (tranne login/register/csrf-token) richiedono header:
- `Authorization: Bearer <jwt_token>`
- `x-csrf-token: <csrf_token>`

### Auth
| Metodo | Path | Descrizione |
|---|---|---|
| GET | `/auth/csrf-token` | Ottieni CSRF token (anche health check) |
| POST | `/auth/login` | Login → JWT token |
| POST | `/auth/register` | Registra utente (admin only) |
| POST | `/auth/logout` | Logout |

### Employees (Dipendenti)
| Metodo | Path | Descrizione |
|---|---|---|
| GET | `/employees` | Lista dipendenti (filtri: role, search, active) |
| GET | `/employees/me` | Profilo corrente + contratto attivo |
| GET | `/employees/:id` | Dettaglio + contratti |
| POST | `/employees` | Crea dipendente (admin) — 20+ campi |
| PATCH | `/employees/:id` | Modifica dipendente |
| GET | `/employees/:id/contracts` | Contratti dipendente |
| POST | `/employees/:id/contracts` | Nuovo contratto (disattiva precedente) |
| PATCH | `/employees/contracts/:id` | Modifica contratto |
| DELETE | `/employees/contracts/:id` | Elimina contratto |

### Vehicles (Veicoli)
| Metodo | Path | Descrizione |
|---|---|---|
| GET | `/vehicles` | Lista (filtri: status, vehicleType, fuelType, search) |
| GET | `/vehicles/:id` | Dettaglio |
| POST | `/vehicles` | Crea veicolo (admin) — 30+ campi |
| PATCH | `/vehicles/:id` | Modifica veicolo |
| DELETE | `/vehicles/:id` | Elimina veicolo |

### Archive (Archivio)
| Metodo | Path | Descrizione |
|---|---|---|
| GET | `/archive/parcels` | Pacchi archiviati (search, date filters, pagination) |
| GET | `/archive/parcels/:id` | Dettaglio pacco archiviato |
| POST | `/archive/parcels/archive` | Archivia manualmente (body: `{parcelIds: [...]}`) |
| POST | `/archive/parcels/auto-archive` | Auto-archivia DELIVERED > N giorni (body: `{olderThanDays: 5}`) |

### Audit
| Metodo | Path | Descrizione |
|---|---|---|
| GET | `/audit` | Log di audit (filtri: action, userId, severity, pagination) |
| GET | `/audit/stats` | Statistiche (totals, bySeverity, exported, expiring) |
| POST | `/audit/export` | Esporta log non esportati (JSON) |
| DELETE | `/audit/cleanup` | Pulizia log scaduti+esportati |
| GET | `/audit/backups` | Lista file backup JSON giornalieri |
| GET | `/audit/backups/:filename` | Download file backup JSON |
| POST | `/audit/backups/generate` | Genera backup audit manuale |

### Reports
| Metodo | Path | Descrizione |
|---|---|---|
| GET | `/reports/dashboard` | KPI dashboard |
| GET | `/reports/backups` | Lista backup report (filtro: type) |
| POST | `/reports/backups/generate` | Genera backup report (body: `{type: "daily"}`) |
| DELETE | `/reports/backups/:id` | Elimina backup report |

### Notifications
| Metodo | Path | Descrizione |
|---|---|---|
| GET | `/notifications` | Notifiche utente corrente (filtri: type, read) |
| GET | `/notifications/count/unread` | Conteggio notifiche non lette |
| PUT | `/notifications/:id/read` | Segna come letta |
| PUT | `/notifications/:id/dismiss` | Archivia/nascondi notifica |
| PUT | `/notifications/read/all` | Segna tutte come lette |
| DELETE | `/notifications/:id` | Elimina notifica |
| GET | `/notifications/rules` | Regole notifica (admin) |
| POST | `/notifications/rules` | Crea regola |
| PATCH | `/notifications/rules/:id` | Modifica regola |
| DELETE | `/notifications/rules/:id` | Elimina regola |
| POST | `/notifications/rules/:id/execute` | Esegui singola regola manualmente |
| POST | `/notifications/rules/run-all` | Esegui tutte le regole attive |

### Shipments (Spedizioni)
| Metodo | Path | Descrizione |
|---|---|---|
| GET | `/shipments` | Lista spedizioni (filtri, paginazione) |
| GET | `/shipments/:codice` | Dettaglio spedizione |
| POST | `/shipments` | Crea spedizione |
| PUT | `/shipments/:codice` | Aggiorna spedizione |
| GET | `/shipments/export/csv` | Export CSV completo (42 colonne) |
| GET | `/shipments/export/csv-simple` | Export CSV semplificato (15 colonne) |
| GET | `/shipments/template/csv` | Template CSV (?schema=simple\|full) |
| POST | `/shipments/import/csv` | Import CSV |
| GET | `/shipments/:codice/qr` | QR code spedizione |
| GET | `/shipments/:codice/label` | Etichetta spedizione |

### Altri endpoint
| Gruppo | Path | Note |
|---|---|---|
| Parcels | `/parcels` | CRUD pacchi |
| Routes | `/routes` | CRUD percorsi |
| Refuels | `/refuels` | Rifornimenti + statistiche |
| Maintenance | `/maintenance` | Manutenzioni veicoli |
| Fines | `/fines` | Multe |
| Tracking | `/tracking` | Posizione live driver |
| Dashboard | `/dashboard` | Widget dati aggregati |
| Webhooks | `/webhooks` | Webhook esterni |
| Doc Expiry | `/doc-expiry` | Scadenze documenti |
| Vehicle Docs | `/vehicle-documents` | Documenti veicoli |
| Employee Docs | `/employee-documents` | Documenti dipendenti |
| Users (legacy) | `/users` | Gestione utenti (usare `/employees`) |

---

## 10. Utenti di test (dal seed)

| Ruolo | Email | Password | Badge |
|---|---|---|---|
| Admin | `admin@logsy.it` | `Admin@Logsy2025!` | LGS-A001 |
| Dispatcher | `giulia.neri@logsy.it` | `Dispatcher@2025!` | LGS-D001 |
| Driver | `marco.rossi@logsy.it` | `Driver@Logsy2025!` | LGS-DR01 |

> ⚠️ Cambiare le password degli account admin dopo il go-live!

### Dati seed (v3.0)

| Entità | Quantità | Note |
|---|---|---|
| Utenti/Dipendenti | 14+ | Con cod.fiscale, indirizzo, patente, badge |
| Veicoli | 12 | Con brand, VIN, assicurazione, revisione, motore |
| Contratti | 1 per utente attivo | INDETERMINATO, con RAL e livello |
| Regole notifica | 7 | Tutte le tipologie trigger |
| Report backup | 12 | Daily, Weekly, Monthly |

```bash
# Re-seed (richiede rebuild se seed.js è cambiato)
cd /home/vanilla/logsy
docker compose build auth_api --no-cache
RUN_SEED=true docker compose up -d --force-recreate auth_api
sleep 20 && docker logs logsy_api --tail 30
sed -i 's/RUN_SEED=true/RUN_SEED=false/' .env
```

## 11. Scheduler & Servizi backend (node-cron)

I seguenti servizi partono automaticamente all'avvio del server (`index.js` → `httpServer.listen()`):

| Servizio | File | Schedule | Descrizione |
|---|---|---|---|
| **Notification Rule Engine** | `services/notificationRuleEngine.js` | `0 8,18 * * *` (08:00, 18:00) | Valuta tutte le regole attive e invia notifiche. 6 trigger: DOCUMENT_EXPIRY, MAINTENANCE_DUE, CONTRACT_EXPIRY, PARCEL_DELAYED, VEHICLE_KM_THRESHOLD, FINE_UNPAID. Dedup 24h via cache in-memory. |
| **Report Scheduler** | `services/reportScheduler.js` | Daily `0 1 * * *`, Weekly `0 2 * * 1`, Monthly `0 3 1 * *` | Genera backup aggregati (pacchi, carburante, manutenzione) e salva in `ReportBackup`. Upsert per tipo+periodo. |
| **Audit Backup Scheduler** | `services/auditBackupScheduler.js` | `30 2 * * *` (02:30) | Esporta audit log del giorno in JSON sotto `/uploads/audit-backups/`. Pulizia automatica DB (log esportati >30g) e file vecchi >30g. |
| **Archive Scheduler** | `services/archiveScheduler.js` | `0 2 * * *` (02:00) | Auto-archivia pacchi DELIVERED con `deliveredAt` > 5 giorni → `ArchivedParcel`. |

### Dipendenze

- `node-cron ^3.0.3` (auth-api)
- `html5-qrcode ^2.3.8` (driver-mobile)

---

## 12. Frontend — Pagine e componenti

### Admin (mini-logistics-app)

| Route | Pagina | Descrizione |
|---|---|---|
| `/` | Home | Landing page |
| `/dashboard` | Dashboard | KPI e grafici |
| `/vehicles` | Vehicles | Lista veicoli + **"Nuovo Veicolo"** (VehicleFormModal) |
| `/vehicles/:plate` | VehicleDetail | Dettaglio + **"Modifica veicolo"** (VehicleFormModal) + QR |
| `/employees` | Employees | Lista dipendenti + **"Nuovo Dipendente"** (EmployeeFormModal) |
| `/employees/:id` | EmployeeDetail | Dettaglio + **"Modifica dipendente"** (EmployeeFormModal) |
| `/notifications` | **NotificationCenter** | Centro notifiche con filtri (lette/non lette/tipo), azioni (segna letta/archivia/elimina) |
| `/notification-rules` | **NotificationRules** | CRUD regole + esecuzione manuale singola/tutte |
| `/report` | Report | Grafici + **sezione backup** (genera daily/weekly/monthly, preview dati, elimina) |
| `/audit` | AuditLog | Tabella audit + **sezione backup file** (lista, download, genera manuale) |
| `/archivio` | Archivio | Flotta + documenti + **sezione pacchi archiviati** (ricerca, filtri, paginazione, dettaglio espandibile) |
| `/scadenzario` | Scadenzario | Scadenze documenti + **link a Regole automatiche e Centro notifiche** |
| `/shipments` | Shipments | Spedizioni + **export CSV semplificato** (15 colonne) + template |

### Driver Mobile (driver-mobile)

| Componente | Descrizione |
|---|---|
| **QrScanner** | Scansione QR reale via fotocamera (html5-qrcode) con fallback input manuale |
| **BackHeader** | Header sticky con back button, titolo, sottotitolo, slot azione destra |
| Animazioni CSS | `page-enter`, `page-exit`, `animate-fade-in` (index.css) |

---

## 13. Troubleshooting

### Container non parte
```bash
docker compose logs <servizio>    # leggi i log
docker compose up <servizio>      # avvia in foreground per debug
```

### DB connection refused
```bash
docker compose ps db              # verifica che sia UP
docker exec logsy_db pg_isready   # test connessione
```

### API non risponde
```bash
docker compose restart auth_api
sleep 15
curl http://localhost/api/auth/csrf-token
```

### Disco pieno
```bash
df -h                              # verifica spazio
docker system df                   # spazio usato da Docker
docker image prune -f              # pulizia
find /home/vanilla/backups -name '*.sql.gz' -mtime +3 -delete  # backups vecchi
```

### Password dimenticata admin
```bash
# Genera hash bcrypt e aggiorna direttamente nel DB
docker exec -it logsy_db psql -U logistics_user logistics -c \
  "UPDATE \"User\" SET password = '\$2b\$10\$...' WHERE email = 'admin@logsy.it';"
# Oppure: Reset completo (vedi sezione 6)
```

## 14. Sicurezza — Checklist

- [x] `.env` in `.gitignore`
- [x] Secrets rigenerati (non quelli del repo)
- [x] Porta 3000 (API) non esposta pubblicamente
- [x] DB e Redis solo rete Docker interna
- [x] Adminer solo profilo dev (non attivo in prod)
- [x] `restart: unless-stopped` su tutti i container
- [x] Log rotation configurata
- [x] Backup DB automatico (cron)
- [x] Gateway Caddy unificato (porta 80/443 unica)
- [ ] HTTPS auto (Caddy pronto, in attesa che i domini DNS puntino alla VM)
- [ ] Repo privata (in corso)
- [ ] Cambio password account admin
- [ ] Firewall host (ufw)

---

## 15. Note di deploy

### Workflow di deploy dal laptop

```bash
# 1. Crea tarball (escludendo node_modules, .git, uploads)
cd /home/vanilla/laboratorio/target/logsy
tar czf /tmp/logsy-deploy.tar.gz \
  --exclude=node_modules --exclude=.git --exclude=uploads/employees \
  docker-compose.yml auth-api/ mini-logistics-app/ driver-mobile/ gateway/

# 2. Upload sulla VM
scp -i ~/laboratorio/myVm_key.pem /tmp/logsy-deploy.tar.gz vanilla@4.180.2.156:/tmp/

# 3. Deploy sulla VM
ssh -i ~/laboratorio/myVm_key.pem vanilla@4.180.2.156 << 'EOF'
cd /home/vanilla/logsy
docker compose down --remove-orphans
find . -maxdepth 1 ! -name '.env' ! -name '.git' ! -name '.' -exec rm -rf {} +
tar xzf /tmp/logsy-deploy.tar.gz
docker compose build --no-cache
docker compose up -d
docker image prune -f
sleep 20
docker compose ps
curl -s http://localhost/api/auth/csrf-token
EOF
```

### Applicare migrazioni SQL

```bash
ssh -i /home/vanilla/laboratorio/myVm_key.pem vanilla@4.180.2.156 << 'EOF'
cd /home/vanilla/logsy
source .env
docker exec -i logsy_db psql -U $POSTGRES_USER $POSTGRES_DB \
  < auth-api/prisma/migrations/20260220_implement_full_schema/migration.sql
docker exec logsy_api npx prisma generate
docker compose restart auth_api
EOF
```

### Prisma — comandi utili

```bash
# Validare schema (locale)
cd auth-api && npx prisma validate

# Rigenerare client (nel container)
docker exec logsy_api npx prisma generate

# Query diretta DB
docker exec -it logsy_db psql -U logistics_user logistics -c \
  'SELECT email, "fiscalCode", department, "badgeNumber" FROM "User" LIMIT 5;'
```
