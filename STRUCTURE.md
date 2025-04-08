# 📁 Progetto: Logistics Platform (Structure Overview)

Questa panoramica rappresenta la struttura del progetto containerizzato per la gestione logistica full-stack, progettato per l’ambiente di **produzione**.

---

## 🧠 Root
- `notes.md`: Appunti, roadmap e specifiche di progetto
- `docker-compose.yml`: Orchestrazione servizi principali (`auth-api`, `postgres`, `adminer`, `mini-logistics-app`)
- **Volumi condivisi**: `pgdata/` (persistenza DB), `uploads/` (file veicoli)

---

## 🔧 Backend – `auth-api/`
Struttura backend Node.js con Express + Prisma

- `index.js`: Entry point Express + middleware + route
- `routes/`: 
  - `auth.js`: Login (JWT) + ruoli
  - `users.js`: Gestione CRUD utenti (admin only)
  - `vehicles.js`: Lista veicoli, assegnazioni
  - `vehicleDocuments.js`: Upload e CRUD documenti veicoli
  - `parcels.js`: CRUD pacchi magazzino
- `prisma/`: 
  - `schema.prisma`: Definizione del DB relazionale
  - `seed.js`: Seed iniziale (ruoli, permessi, admin)
- `middleware/auth.js`: Verifica token JWT, autorizzazioni
- `.env`: Config `DATABASE_URL`, `JWT_SECRET`, `PORT`
- `Dockerfile`: Build immagine backend
- `wait-for-db.sh` (opzionale): Script avvio ritardato
- `uploads/`: Documenti veicoli (PDF, immagini, ecc.)

---

## 🖥️ Frontend – `mini-logistics-app/`
Frontend React moderno (Vite + Tailwind CSS)

- `src/pages/`:
  - `Home.jsx`: Dashboard post-login
  - `Login.jsx`: Form autenticazione
  - `UsersAdmin.jsx`: CRUD utenti (admin)
  - `Vehicles.jsx`: Tabella veicoli con link dettaglio
  - `VehicleDetail.jsx`: Scheda veicolo + documenti
  - `Warehouse.jsx`: Visualizzazione + gestione pacchi (in sviluppo)
- `src/components/`:
  - `Layout.jsx`: Wrapper layout generale
  - `Navbar.jsx`: Navigazione + logout
  - `RequireAuth.jsx`: Redirect in base al JWT
  - `ParcelModal.jsx`: Form modale per pacchi
- `src/utils/`:
  - `auth.js`: Helpers JWT
  - `parcel.js`: Funzioni fetch pacchi (GET, POST, PUT, DELETE)
- `public/assets/`: Immagini statiche
- `vite.config.js` / `tailwind.config.js`: Configurazioni frontend
- `Dockerfile`: Build React + deploy statico con Nginx
- `nginx.conf`: SPA-ready reverse proxy

---

## 🛠 Tools & Integrazioni
- **PostgreSQL**: Container DB, persistente via volume
- **Adminer**: UI accesso rapido al DB `logistics`
  - URL: http://localhost:8081
  - User: `logistics_user`
  - Pass: `strongpass`
- **Prisma ORM**: gestione DB, migrazioni, seed, client JS
- **JWT**: login sicuro con scadenza
- **Multer**: upload file/documenti in Express

---

## ✅ Stato Attuale
- ✔️ Login con token JWT funzionante
- ✔️ Protezione route frontend
- ✔️ CRUD utenti via dashboard admin
- ✔️ Veicoli fetch da backend + dettaglio veicolo
- ✔️ Upload documenti mezzi
- ✔️ Adminer attivo per query rapide
- ✔️ Seed automatico ruoli/utenti
- ✔️ Magazzino visibile (CRUD pacchi in sviluppo)
- ✔️ Docker funzionante con avvio manuale `migrate` + `seed`

---

## 🧪 Comandi Utili

### ▶ Avvio ambiente completo:
```bash
docker compose up --build
docker exec -it auth_api sh
npx prisma migrate deploy
npx prisma db seed
exit
=================================
🚀 Roadmap (Produzione)
 Completamento CRUD pacchi (Warehouse.jsx + Modal)

 Assegnazione pacchi a rotte

 Creazione Waybill + tracking

 Reportistica (grafici, storico veicoli)

 Dashboard driver/operator differenziate

 Refactor VehicleDetail (grafici + filtri)

 Backup automatico DB

 .env separati per env dev / prod