auth-api/
├── index.js                  # Entrypoint Express + Rotte + Middleware
├── .env                      # Variabili env (PORT, DB, JWT)
├── Dockerfile                # Costruzione container backend
├── docker-compose.yml        # Setup DB, backend, frontend e Adminer
├── prisma/                   # Configurazione Prisma ORM
│   ├── schema.prisma         # Modello del database (User, Role, etc.)
│   └── seed.js               # Script per popolamento iniziale (ruoli, permessi, admin)
├── routes/
│   ├── auth.js               # Login + Register
│   └── users.js              # CRUD Utenti, solo admin
└── middleware/
    └── auth.js              # Middleware JWT
===================================================
mini-logistics-app/
├── public/                   # File pubblici (favicon, vite.svg)
├── index.html                # HTML base
├── vite.config.js            # Configurazione Vite + path
├── .env                      # VITE_API_URL=http://localhost:3000
├── src/
│   ├── main.jsx              # Entrypoint React
│   ├── index.css             # Tailwind base
│   ├── assets/               # Immagini usate nella dashboard
│   ├── components/
│   │   ├── Layout.jsx        # Template base con Navbar
│   │   ├── Navbar.jsx        # Navigazione e logout
│   │   └── RequireAuth.jsx   # Protezione rotte con token
│   ├── pages/
│   │   ├── Login.jsx         # Form login
│   │   ├── Home.jsx          # Dashboard (sezioni per ruolo)
│   │   ├── UsersAdmin.jsx    # CRUD utenti
│   │   ├── Vehicles.jsx      # Gestione veicoli (da estendere)
│   │   └── VehicleDetail.jsx # Dettaglio veicolo
│   └── utils/
│       └── auth.js           # Decodifica JWT + helper
======================================================
🧩 Database PostgreSQL
Struttura gestita da Prisma con le seguenti entità:

User: utente autenticato

Role: admin, driver, operator

Permission: permessi granulari (opzionali)

RolePermission: mappa permessi ai ruoli

Vehicle: assegnato a utente

Route: viaggio con partenza/arrivo

Waybill: bordereau (collega route + user)

Parcel: pacchi associati al waybill
======================================================
reset db + seed
docker compose exec auth_api npx prisma migrate reset
======================================================
🔁 Flusso utente (semplificato)
Login/Register (/login, /register)

Ottiene token JWT se credenziali corrette.

Accesso protetto (/)

RequireAuth verifica JWT e carica dati utente.

Dashboard visiva

Mostra sezioni in base al ruolo (admin, driver, operator).

Azioni disponibili

Admin → gestione utenti, veicoli, etc.

Driver → assegnazioni e rotte (da implementare).

Operator → attività ufficio (da implementare).
======================================================
User
 ├── id
 ├── email
 ├── password (hashed)
 ├── roleId ➝ Role.id
 └── [hasMany] Vehicle, Waybill

Role
 ├── id
 ├── name (admin/driver/operator)
 └── [hasMany] User

Vehicle
 ├── id
 ├── plate
 ├── assignedUserId ➝ User.id

Route
 ├── id
 ├── vehicleId ➝ Vehicle.id
 ├── [hasMany] Waybill

Waybill
 ├── id
 ├── userId ➝ User.id
 ├── routeId ➝ Route.id
 └── [hasMany] Parcel

Parcel
 ├── id
 ├── waybillId ➝ Waybill.id
===========================================

per problemi con la migrazione o tipo 'P2021' / seed copiare interamente i comandi qui sotto:  

# 1. Ricostruisci le migration da schema
docker compose exec auth_api npx prisma migrate dev --name init

# 2. Rigenera il client
docker compose exec auth_api npx prisma generate

# 3. Reset completo con seed
docker compose exec auth_api npx prisma migrate reset
=============================================
per problemi con la visualizzazione dei dettagli veicolo(temporaneo)

# faccio login da terminale, recupero il token
curl -X POST http://localhost:3000/api/auth/login   -H "Content-Type: application/json"   -d '{"email":"admin@root.com", "password":"admin123"}'
# poi lancio l'auth 
curl -H "Authorization: Bearer <il token qui>  http://localhost:3000/api/vehicles/by-plate/AA123BB
# poi rimuovo dal container (per sicurezza) il client e lo rigenero
docker compose exec auth_api rm -rf node_modules/@prisma/client
docker compose exec auth_api npx prisma generate

==========================================
per popolare il db 

docker exec -it auth_api sh
npx prisma migrate deploy
npx prisma db seed
exit

==========================================
## 📋 Day 3 — Paginazione, Filtri, Accesso, Driver-Mobile (19 fix)

### Fase 1 — Backend: Paginazione su 5 endpoint GET
File modificati: `vehicles.js`, `routes.js`, `refuels.js`, `maintenance.js`, `fines.js`

**Pattern applicato:** `page` (default 1), `limit` (default 100, max 200),
risposta envelope `{ data: [...], total, page, limit }`,
query atomica con `prisma.$transaction([count, findMany])`.

- `GET /api/vehicles` — paginazione + ordinamento
- `GET /api/routes` — paginazione + filtri server-side `driverId`, `vehicleId`, `status`
- `GET /api/refuels` — paginazione
- `GET /api/maintenance` — paginazione  
- `GET /api/fines` — paginazione

### Fase 2 — Backend: Controllo accesso /by-plate
- `GET /api/vehicles/by-plate/:plate` ora verifica `role === admin || id === assignedUserId`
  (prima era aperto a qualsiasi utente autenticato → information disclosure)

### Fase 3 — Frontend mini-logistics-app: Unwrap envelope (12 fix)
File modificati: `Vehicles.jsx`, `Refuels.jsx`, `Maintenance.jsx`, `Fines.jsx`,
`UsersAdmin.jsx`, `VehicleDetail.jsx`, `EmployeeDetail.jsx`, `MyDeliveries.jsx`, `utils/route.js`

- Ogni `setXxx(data)` → `setXxx(data.data || [])`
- `EmployeeDetail.jsx`: usato `?driverId=${id}` server-side (prima scaricava TUTTE le route e filtrava in JS)
- `utils/route.js fetchRoutes()`: `return json.data || json` per retrocompatibilità

### Fase 4 — Driver-mobile: Deep Review & Fix (7 fix)

**[SECURITY]** Credenziali hardcoded rimosse da `Login.jsx` (erano `marco@logsy.it / Driver@123` come default nel form)
**[SECURITY]** `submitDelivery()` — aggiunto `X-CSRF-Token` + `credentials: 'include'` (prima il PUT mark-delivered falliva con 403)
**[SECURITY]** `Login.jsx` — aggiunto `credentials: 'include'` al fetch login
**[BUG]** `submitDelivery()` — aggiunto gestione 401 (redirect a /login se token scaduto)
**[BUG]** `DeliveryStatus.jsx` L552 — className syntax error: `font-mono={k === 'Codice'}` era dentro stringa statica, convertito in template literal
**[BUG]** `BottomNav.jsx` — aggiunto `relative` al pulsante padre per posizionamento `absolute` dell'indicatore attivo
**[BUG]** `index.html` — `<body class="bg-gray-50">` conflitto con tema dark, sostituito con `style="background:#0f172a"`

### Note per Day 4
(a) `fetchAPI()` in `api.js` (driver-mobile) non gestisce automaticamente CSRF per mutations — centralizzare
(b) Ogni pagina driver-mobile fa fetch indipendente di `/api/parcels/my-deliveries` — valutare React Context/store
(c) `MapView.jsx` geocoding sequenziale con delay 1.1s per parcel — molto lento con tanti pacchi  
(d) Package.json driver-mobile contiene `axios` e `react-leaflet` come dipendenze mai usate → rimuovere
(e) Mancano i file icona PWA (`logsy-icon.svg`, `logsy-icon-192.png`) referenziati da manifest.json e sw.js
(f) `index.css` driver-mobile: stili duplicati Tailwind @layer base vs CSS raw (flash tema chiaro/scuro)

==========================================
## 📋 Day 4 — Hardening & consolidamento pre-briefing

### Driver-mobile (consolidamento)
- `fetchAPI` centralizzata con auto-CSRF su metodi mutativi + retry singolo su `403` (refresh token CSRF)
- Context condiviso `ParcelsProvider` (stale-while-revalidate 30s) per evitare fetch duplicati su 5 pagine
- CSS base consolidata per eliminare flash tema chiaro/scuro
- Dipendenze rimosse: `axios`, `react-leaflet`
- PWA: aggiunta icona `logsy-icon-192.png` in `manifest.json`

### Backend hardening (security)
- `shipments.js`: aggiunto `csrfProtection` su `POST /`, `POST /import/csv`, `PUT /:codice`
- `parcels.js`: eliminato mass assignment su `POST /bulk` con allowlist (`BULK_ALLOWED_FIELDS`)
- `parcels.js`: aggiunto `csrfProtection` su `PUT /:id/mark-delivered`
- `docExpiry.js`: aggiunto `csrfProtection` su `POST /check`
- `vehicles.js`: `assigned_user` limitato con `select` (no campi sensibili/hash)
- `users.js`: `/drivers` protetta con `requireAdminOrDispatcher` + `vehicles` ridotte via `select`
- Leak `err.message` sostituiti con messaggio generico e logging server-side in:
  - `routes/users.js`
  - `routes/shipments.js`
  - `routes/vehicleDocuments.js`
  - `routes/employeeDocuments.js`
- `middleware/csrf.js`: introdotti TTL (`CSRF_TTL_MS`) e cap dimensionale (`CSRF_MAX_SESSIONS`) con pruning
- `index.js`: CORS prod-safe (localhost solo fuori produzione) + global error handler Express

### Verifica runtime Day 4
- Rebuild immagini: `auth_api`, `frontend`, `driver-mobile`
- Restart stack completo con workaround `docker-compose down && up -d`
- Smoke test:
  - API health `200 OK`
  - CSRF enforcement `POST /api/shipments` senza token → `403`
  - stessa rotta con CSRF valido → `400` di validazione (comportamento corretto)

### Rimanenze note (non bloccanti)
- Possibile hardening ulteriore: role-scoping su alcune liste driver (`parcels/routes/refuels/fines/maintenance`) se richiesto dal briefing
- Possibile rifinitura validazioni input su endpoint `employees` (POST / metrics PATCH)

==========================================
## 📋 Day 5 — Caddy Gateway + Fix Driver PWA 404

### Problema: Driver 404 sugli asset
- L'app driver su `/driver/` richiedeva gli asset da `/assets/index-xxx.js` invece di `/driver/assets/index-xxx.js`
- **Root cause**: `vite.config.js` del driver-mobile non aveva `base: '/driver/'`
- **Fix**: aggiunto `base: '/driver/'` in `driver-mobile/vite.config.js`
- Aggiornato anche `manifest.json` con i path corretti per icone e start_url

### Migrazione da nginx a Caddy
- Gateway unificato: un solo container Caddy serve frontend admin + driver PWA + reverse proxy API
- **Dockerfile** (`gateway/Dockerfile`): build multi-stage in 3 step
  1. Stage 1: build frontend (mini-logistics-app) con Node 20
  2. Stage 2: build driver (driver-mobile) con Node 18, `base: '/driver/'`
  3. Stage 3: `caddy:2-alpine`, copia i dist + Caddyfile
- **Caddyfile** (`gateway/Caddyfile`): routing su porta :80
  - `/api/*`, `/socket.io/*`, `/uploads/*` → reverse_proxy auth_api:3000
  - `/driver/*` → file_server da /srv/driver con SPA fallback (handle_path strips prefix)
  - `/` → file_server da /srv/frontend con SPA fallback
  - Compressione gzip + zstd
- **docker-compose.yml**: porta 80+443, volumi caddy_data + caddy_config
- File obsoleti rimasti nel repo (non più usati): `gateway/nginx.conf`, `gateway/entrypoint.sh`

### Accesso produzione (VM 4.180.2.156)
- Admin: `http://4.180.2.156/`
- Driver: `http://4.180.2.156/driver/`
- API: `http://4.180.2.156/api/auth/csrf-token`

### Note per dopo
- Quando i DNS di `logsway.it`/`app.logsway.it` punteranno alla VM → aggiornare Caddyfile con domini → auto-HTTPS Let's Encrypt
- Aggiornare `.env` con URL https
- Rimuovere `gateway/nginx.conf` e `gateway/entrypoint.sh` dal repo
- Aggiornare pipeline CI/CD per riflettere il nuovo gateway Caddy
