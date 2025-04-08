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
