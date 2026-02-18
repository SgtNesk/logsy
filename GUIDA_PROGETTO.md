# Logsy — Guida Tecnica al Progetto

Logsy è una piattaforma di gestione logistica. Gestisce pacchi, veicoli, dipendenti, rotte e consegne attraverso un'API REST, un pannello web e un'app mobile per gli autisti.

Questo documento spiega come è strutturato il progetto, come funziona e come lavorarci.

---

## Architettura

Il sistema è composto da 6 servizi Docker orchestrati con `docker-compose`:

```
┌─────────────┐     ┌──────────────┐     ┌──────────────┐
│  Frontend    │     │ Driver Mobile │     │   Adminer    │
│  :8080       │     │  :3001        │     │   :8081      │
└──────┬───────┘     └──────┬────────┘     └──────┬───────┘
       │                    │                     │
       └────────────┬───────┘                     │
                    ▼                             │
             ┌─────────────┐                      │
             │   Auth API  │◄─────────────────────┘
             │   :3000     │
             └──┬──────┬───┘
                │      │
          ┌─────▼┐  ┌──▼────┐
          │ Redis│  │Postgres│
          │ :6379│  │ :5433  │
          └──────┘  └────────┘
```

| Servizio | Tecnologia | Porta | Cosa fa |
|---|---|---|---|
| `logsy_api` | Node.js 18 + Express | 3000 | API REST, autenticazione, Socket.io |
| `logsy_frontend` | React + Vite, servito da nginx | 8080 | Pannello gestionale (admin/dispatcher) |
| `logsy_driver_mobile` | React + Vite, servito da nginx | 3001 | App mobile per gli autisti |
| `logsy_db` | PostgreSQL 15 | 5433 | Database relazionale |
| `logsy_redis` | Redis 7 | 6379 | Cache delle risposte API |
| `logsy_adminer` | Adminer | 8081 | Interfaccia web per ispezionare il database |

---

## Come avviare il progetto

```bash
# Dalla root del progetto (/logsy)
docker-compose up -d

# Verifica che tutti i container siano attivi
docker-compose ps

# Per vedere i log dell'API in tempo reale
docker logs -f logsy_api
```

Al primo avvio, l'API esegue automaticamente:
1. `prisma migrate deploy` — applica le migrazioni al database
2. `prisma db seed` — popola il database con dati di test
3. `node index.js` — avvia il server

Per ricostruire tutto da zero:

```bash
# IMPORTANTE: docker-compose v1.29 crasha con "ContainerConfig" se prova a
# ricreare container esistenti costruiti con Docker Engine recente.
# La procedura corretta è rimuovere prima i container, poi fare up (non up --build):

docker stop $(docker ps -q --filter "name=logsy")
docker rm $(docker ps -aq --filter "name=logsy")
docker system prune -f
docker-compose build
docker-compose up -d
```

> **Nota su `docker-compose start` (VS Code):** Il comando `start` riavvia container già esistenti senza ricrearli — questo funziona sempre. Usarlo per i riavvii normali. Usare la procedura sopra solo quando si ricostruiscono le immagini.

---

## Struttura delle cartelle

```
logsy/
├── docker-compose.yml          # Orchestrazione di tutti i servizi
├── auth-api/                   # Backend (API REST)
│   ├── index.js                # Entry point: monta rotte, middleware, Socket.io
│   ├── Dockerfile
│   ├── package.json
│   ├── middleware/
│   │   ├── auth.js             # Verifica JWT e controllo ruoli
│   │   ├── csrf.js             # Protezione CSRF (token in memoria)
│   │   ├── cache.js            # Cache Redis con TTL configurabile
│   │   ├── logger.js           # Logging strutturato (Winston)
│   │   ├── rateLimiters.js     # Rate limiting per endpoint
│   │   ├── validation.js       # Validazione input (express-validator)
│   │   └── fileUpload.js       # Upload file con Multer
│   ├── routes/
│   │   ├── auth.js             # Login, registrazione, CSRF token
│   │   ├── users.js            # CRUD utenti
│   │   ├── parcels.js          # CRUD pacchi + GET /:id/label (etichetta QR)
│   │   ├── vehicles.js         # CRUD veicoli
│   │   ├── employees.js        # CRUD dipendenti
│   │   ├── routes.js           # CRUD rotte di consegna
│   │   ├── dashboard.js        # Statistiche aggregate
│   │   ├── notifications.js    # Notifiche in tempo reale
│   │   ├── refuels.js          # Rifornimenti veicoli
│   │   ├── maintenance.js      # Manutenzioni veicoli
│   │   ├── fines.js            # Multe veicoli
│   │   ├── archive.js          # Archiviazione dati
│   │   ├── employeeDocuments.js
│   │   └── vehicleDocuments.js
│   ├── services/
│   │   └── emailService.js     # Notifiche email (nodemailer, fallback console.log)
│   └── prisma/
│       ├── schema.prisma       # Schema del database (modelli, relazioni, enum)
│       ├── seed.js             # Dati di test iniziali
│       └── migrations/         # Migrazioni SQL versionate
├── mini-logistics-app/         # Frontend React (pannello admin)
│   ├── src/
│   │   ├── App.jsx
│   │   ├── pages/              # Pagine: Dashboard, Employees, Vehicles, ecc.
│   │   ├── components/         # Componenti riutilizzabili (Navbar, Modal, ecc.)
│   │   └── utils/              # Socket.io client, helpers
│   └── public/
└── driver-mobile/              # App driver (container indipendente)
    └── src/
        ├── pages/              # Login, DeliveryApp, DeliveryStatus, RouteOverview
        └── components/
```

---

## Come funziona l'autenticazione

Il flusso è in 3 passaggi:

### 1. Ottenere un token CSRF

```
GET /api/auth/csrf-token
→ { "csrfToken": "abc123..." }
```

Il server genera un token casuale e lo salva in memoria. Va incluso in tutte le richieste POST/PUT/DELETE.

### 2. Login

```
POST /api/auth/login
Headers: { "X-CSRF-Token": "abc123..." }
Body: { "email": "admin@logsy.it", "password": "Admin@123" }
→ { "token": "eyJhbG...", "user": { ... } }
```

Il server verifica la password con `bcrypt.compare()`, e se corretta restituisce un JWT firmato con `HS256`, valido **1 ora**.

### 3. Richieste autenticate

```
GET /api/parcels
Headers: { "Authorization": "Bearer eyJhbG..." }
```

Il middleware `authenticateToken` decodifica il JWT e popola `req.user` con `{ id, email, roleId, role }`.

---

## Utenti di test

Sono creati automaticamente dal seed (`prisma/seed.js`):

| Ruolo | Email | Password |
|---|---|---|
| Admin | `admin@logsy.it` | `Admin@123` |
| Admin | `admin@logistics.com` | `StrongPassword@123` |
| Driver | `marco@logsy.it` | `Driver@123` |
| Driver | `luca@logsy.it` | `Driver@123` |
| Driver | `francesca@logsy.it` | `Driver@123` |
| Driver | `davide@logsy.it` | `Driver@123` |
| Driver | `elena@logsy.it` | `Driver@123` |
| Dispatcher | `giulia@logsy.it` | `Dispatcher@123` |
| Dispatcher | `alessio@logsy.it` | `Dispatcher@123` |
| Dispatcher | `sara@logsy.it` | `Dispatcher@123` |

---

## Endpoint API principali

Tutti gli endpoint sono sotto `/api`. Le richieste di lettura (`GET`) usano cache Redis. Le richieste di scrittura (`POST/PUT/DELETE`) richiedono il token CSRF nell'header `X-CSRF-Token`.

| Metodo | Endpoint | Autenticazione | Descrizione |
|---|---|---|---|
| GET | `/health` | No | Stato del server |
| GET | `/api/auth/csrf-token` | No | Genera token CSRF |
| POST | `/api/auth/login` | CSRF | Login, restituisce JWT |
| GET | `/api/me` | JWT | Profilo utente corrente |
| GET | `/api/my-deliveries` | JWT | Pacchi assegnati al driver corrente |
| GET | `/api/parcels` | JWT | Lista pacchi (paginata) |
| POST | `/api/parcels` | JWT + CSRF | Crea nuovo pacco |
| GET | `/api/parcels/:id/label` | JWT o `?token=` | Etichetta QR stampabile (HTML 100×150mm) |
| GET | `/api/vehicles` | JWT | Lista veicoli |
| GET | `/api/employees` | JWT | Lista dipendenti |
| GET | `/api/routes` | JWT | Lista rotte |
| GET | `/api/dashboard` | JWT | Statistiche aggregate |
| GET | `/api/notifications` | JWT | Notifiche utente |
| GET | `/api/refuels` | JWT | Rifornimenti |
| GET | `/api/maintenance` | JWT | Manutenzioni |
| GET | `/api/fines` | JWT | Multe |
| GET | `/api/archive` | JWT | Dati archiviati |

---

## Database (Prisma)

Lo schema è in `auth-api/prisma/schema.prisma`. I modelli principali:

- **User** — Utente con ruolo (Admin, Driver, Dispatcher), metriche KPI in JSON
- **Role** / **Permission** / **RolePermission** — Sistema RBAC (Role-Based Access Control)
- **Vehicle** — Veicolo con targa, km, metriche consumo
- **Parcel** — Pacco con stato (`PENDING → ASSIGNED → PICKED_UP → IN_TRANSIT → DELIVERED`), dati mittente/destinatario
- **Route** — Rotta di consegna con veicolo e driver assegnati
- **Waybill** — Lettera di vettura che raggruppa più pacchi su una rotta
- **Notification** — Notifica in tempo reale legata a un utente (e opzionalmente a un pacco)
- **Refuel** / **Maintenance** / **Fine** — Dati operativi dei veicoli
- **EmployeeDocument** / **VehicleDocument** — File allegati (patenti, certificati, assicurazioni)

Per modificare lo schema:

```bash
# 1. Modifica schema.prisma
# 2. Crea una migrazione
docker exec logsy_api npx prisma migrate dev --name nome_migrazione

# 3. Per rigenerare il client senza migrare
docker exec logsy_api npx prisma generate
```

---

## Sicurezza

Il progetto implementa diversi livelli di protezione:

| Misura | Dove | Cosa fa |
|---|---|---|
| **Helmet** | `index.js` | Imposta header HTTP sicuri: CSP, HSTS, X-Frame-Options, X-Content-Type-Options |
| **CSRF** | `middleware/csrf.js` | Token monouso in memoria, confronto timing-safe |
| **JWT** | `middleware/auth.js` | Token firmato HS256, scadenza 1 ora |
| **bcrypt** | `routes/auth.js` | Hash password con 10 salt rounds |
| **Rate Limiting** | `middleware/rateLimiters.js` | 60 req/min globale, 5 tentativi/15min sul login |
| **CORS** | `index.js` | Whitelist di origini consentite |
| **Validazione input** | `middleware/validation.js` | Sanitizzazione con express-validator |
| **RBAC** | `middleware/auth.js` | `requireRole()`, `requireAdmin()`, `requireDriver()` |

---

## Real-time con Socket.io

Il server espone un'istanza Socket.io su `ws://localhost:3000`. Gli eventi disponibili:

| Evento | Direzione | Descrizione |
|---|---|---|
| `joinFleet` | Client → Server | Il client si unisce alla stanza "fleet" |
| `fleetUpdate` | Server → Client | Aggiornamento broadcast alla flotta |
| `parcelStatusUpdate` | Client → Server | Cambio stato pacco |
| `parcelStatusChanged` | Server → Client | Broadcast cambio stato a tutti i client |

Nel frontend, la connessione Socket.io è in `src/utils/socket.js`.

---

## Cache Redis

Il middleware `cache.js` funziona così:

1. Su una `GET`, controlla se la risposta è già in Redis (chiave = URL della richiesta)
2. Se sì, restituisce la versione cached senza toccare il database
3. Se no, esegue la query, salva il risultato in Redis con un TTL (tempo di vita), e risponde
4. Le operazioni di scrittura (`POST/PUT/DELETE`) invalidano la cache dei percorsi correlati

I TTL sono configurati per rotta nel mounting:
- Dashboard: 600 secondi (10 minuti)
- Pacchi, veicoli, dipendenti: 300 secondi (5 minuti)
- Notifiche: nessuna cache (dati in tempo reale)

---

## Comandi utili

```bash
# Vedere i log dell'API
docker logs -f logsy_api

# Aprire una shell nel container API
docker exec -it logsy_api sh

# Query diretta al database
docker exec logsy_db psql -U logistics_user -d logistics -c "SELECT id, email, \"roleId\" FROM \"User\";"

# Svuotare la cache Redis
docker exec logsy_redis redis-cli FLUSHALL

# Ri-eseguire il seed (sovrascrive i dati)
docker exec logsy_api npx prisma db seed

# Controllare lo stato di salute dell'API
curl http://localhost:3000/health
```

---

## Come aggiungere una nuova rotta API

Esempio: vuoi aggiungere un endpoint per i clienti.

1. **Crea il file rotta** in `auth-api/routes/customers.js`:

```javascript
const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  const customers = await prisma.customer.findMany();
  res.json(customers);
});

module.exports = router;
```

2. **Registra la rotta** in `auth-api/index.js`:

```javascript
const customersRoutes = require('./routes/customers');
// ...
app.use('/api/customers', rateLimiters.api, cacheMiddleware(300), customersRoutes);
```

3. **Se serve un nuovo modello**, aggiungilo in `prisma/schema.prisma` e crea la migrazione.

---

## Etichetta QR stampabile (L9)

Ogni pacco ha un'etichetta generabile via `GET /api/parcels/:id/label`. Restituisce una pagina HTML ottimizzata per la stampa (100×150mm) con:
- QR code (via api.qrserver.com) che codifica l'ID del pacco
- Dati destinatario, stato, rotta assegnata
- Barcode testuale (codice pacco)
- CSS `@media print` con `page-break-inside: avoid`

Poiché viene aperta in una nuova scheda (dove non si può inviare l'header `Authorization`), il middleware `auth.js` accetta il token JWT anche come query param:

```
GET /api/parcels/abc123/label?token=eyJhbG...
```

Nel frontend (Warehouse.jsx), il bottone **🖨️ Etichetta** nel modal QR apre direttamente:

```javascript
window.open(`${API_URL}/api/parcels/${id}/label?token=${token}`, '_blank');
```

---

## Notifiche email (L15)

Il servizio è in `auth-api/services/emailService.js` e usa **nodemailer**.

In sviluppo (variabili SMTP non impostate) le email vengono stampate su `console.log`. In produzione, configurare le variabili d'ambiente:

| Variabile | Esempio |
|---|---|
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | `noreply@azienda.it` |
| `SMTP_PASS` | `password_app` |
| `SMTP_FROM` | `"Logsy" <noreply@azienda.it>` |
| `APP_URL` | `https://logsy.azienda.it` |

Gli eventi che inviano email:

| Funzione | Trigger | Destinatario |
|---|---|---|
| `emailParcelCreated` | `POST /api/parcels` | Utente che ha creato il pacco |
| `emailDriverAssigned` | Route create/assign con driverId | Driver assegnato |
| `emailParcelStatusChanged` | `PATCH /api/parcels/:id/status` → IN_TRANSIT / DELIVERED / FAILED | `parcel.recipientEmail` |

Tutti i trigger sono non-bloccanti (`.catch(() => {})`): un errore SMTP non impatta la risposta API.

---

## Errori comuni

| Problema | Causa probabile | Soluzione |
|---|---|---|
| `Cannot POST /login` | L'endpoint corretto è `/api/auth/login` | Usa il percorso completo |
| `CSRF token mismatch` | Token scaduto o non inviato | Richiedi un nuovo token con `GET /api/auth/csrf-token` |
| `Token mancante` | Header `Authorization` assente | Aggiungi `Authorization: Bearer <token>` |
| `prisma.xxx is not a function` | Il client Prisma non è aggiornato dopo una modifica allo schema | Esegui `npx prisma generate` dentro il container |
| Container non parte | Porta già occupata | Controlla con `docker ps` e ferma i container in conflitto |
| Database vuoto dopo restart | I volumi sono stati cancellati con `-v` | Il seed viene ri-eseguito automaticamente al prossimo `up` |

---

## Porte riepilogative

| Porta | Servizio | URL |
|---|---|---|
| 3000 | API REST | `http://localhost:3000` |
| 8080 | Pannello gestionale | `http://localhost:8080` |
| 3001 | App driver mobile | `http://localhost:3001` |
| 8081 | Adminer (DB browser) | `http://localhost:8081` |
| 5433 | PostgreSQL | `localhost:5433` (user: `logistics_user`, pass: `strongpass`, db: `logistics`) |
| 6379 | Redis | `localhost:6379` |
