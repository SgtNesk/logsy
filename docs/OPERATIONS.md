# Logsy — Guida Operativa Infrastruttura

> Documento vivente — aggiornare ad ogni modifica infrastrutturale.
> Ultimo aggiornamento: 2026-02-20

---

## 1. Architettura

```
Internet
   │
   ├── :8080 ──→ [nginx] Frontend (mini-logistics-app)
   │                 └── /api/*  ──→ [auth_api:3000] (reverse proxy)
   │                 └── /socket.io/* ──→ [auth_api:3000]
   │                 └── /uploads/* ──→ [auth_api:3000]
   │
   └── :3001 ──→ [nginx] Driver Mobile App
                     └── /api/*  ──→ [auth_api:3000] (reverse proxy)
                     └── /socket.io/* ──→ [auth_api:3000]

Docker internal network:
   ├── auth_api     (Node.js :3000)  ← NON esposta pubblicamente
   ├── db           (PostgreSQL :5432) ← solo interno
   └── redis        (Redis :6379) ← solo interno
```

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
| 8080 | Frontend | ✅ |
| 3001 | Driver Mobile | ✅ |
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
| `FRONTEND_URL` | URL frontend (per CORS) | `http://<IP>:8080` |
| `DRIVER_MOBILE_URL` | URL driver app (per CORS) | `http://<IP>:3001` |
| `APP_URL` | URL app | `http://<IP>:8080` |
| `RUN_SEED` | Esegui seed al boot | `true` solo al primo avvio |
| `NODE_ENV` | Ambiente | `production` |

## 6. Comandi operativi

### Status
```bash
cd /home/vanilla/logsy
docker compose ps                        # stato container
docker compose logs -f auth_api          # log API in tempo reale
docker compose logs --tail=100 auth_api  # ultime 100 righe
curl -s http://localhost:8080/api/auth/csrf-token  # health check
```

### Restart
```bash
docker compose restart              # restart senza rebuild
docker compose up -d --force-recreate  # recreate container
```

### Aggiornamento codice (manuale)
```bash
cd /home/vanilla/logsy
git pull origin master
docker compose build --no-cache
docker compose up -d --force-recreate --remove-orphans
docker image prune -f   # pulizia immagini vecchie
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

## 8. Utenti di test (dal seed)

| Ruolo | Email | Password |
|---|---|---|
| Admin | `admin@logsy.it` | `Admin@Logsy2025!` |
| Dispatcher | `giulia.neri@logsy.it` | `Dispatcher@2025!` |
| Driver | `marco.rossi@logsy.it` | `Driver@Logsy2025!` |

> ⚠️ Cambiare le password degli account admin dopo il go-live!

## 9. Troubleshooting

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
curl http://localhost:8080/api/auth/csrf-token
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

## 10. Sicurezza — Checklist

- [x] `.env` in `.gitignore`
- [x] Secrets rigenerati (non quelli del repo)
- [x] Porta 3000 (API) non esposta pubblicamente
- [x] DB e Redis solo rete Docker interna
- [x] Adminer solo profilo dev (non attivo in prod)
- [x] `restart: unless-stopped` su tutti i container
- [x] Log rotation configurata
- [x] Backup DB automatico (cron)
- [ ] HTTPS (in attesa dominio)
- [ ] Repo privata (in corso)
- [ ] Cambio password account admin
- [ ] Firewall host (ufw)
