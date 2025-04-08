📁 Progetto: Logistics Platform (Structure Overview)
Questa panoramica rappresenta la struttura del progetto containerizzato per la gestione logistica full-stack, progettato per l’ambiente di produzione.

🧠 Root
notes.md: Documentazione, roadmap e specifiche di progetto.

docker-compose.yml: Orchestrazione dei servizi principali:

auth-api (backend API)

postgres (database PostgreSQL)

adminer (interfaccia per il DB)

mini-logistics-app (frontend React)

🔧 Backend – auth-api/
Struttura del backend realizzato in Node.js con Express e Prisma:

index.js:

Entry point dell’API, configurazione di Express, CORS e middleware.

Montaggio delle rotte:

/api/auth → Autenticazione (login, registrazione)

/api/users → CRUD utenti (gestione admin)

/api/vehicles → Gestione veicoli (lista, dettaglio, documenti)

/api/vehicle-docs → Upload e gestione documenti dei veicoli

/api/parcels → CRUD pacchi del magazzino

Rotte aggiuntive per ottenere informazioni dell’utente autenticato (/api/me).

Serve file statici dalla cartella uploads/.

routes/:

auth.js: Gestione login e registrazione.

users.js: CRUD per gli utenti.

vehicles.js: Endpoint per la gestione dei veicoli.

vehicleDocuments.js: Upload e gestione dei documenti dei veicoli.

parcels.js: Endpoint per la gestione dei pacchi (fetch, creazione, modifica, eliminazione).

middleware/auth.js:

Middleware per la verifica del token JWT e protezione delle rotte.

prisma/:

schema.prisma: Definizione del database relazionale (User, Role, Vehicle, Parcel, Route, Waybill, ecc.).

seed.js: Script di seeding iniziale che popola il database con:

2 utenti admin

5 veicoli (mock)

10 pacchi (mock)

.env:

Configurazioni di ambiente (es. DATABASE_URL, JWT_SECRET, PORT).

Dockerfile:

Build del container backend.

🖥️ Frontend – mini-logistics-app/
Frontend realizzato con React, Vite e Tailwind CSS:

src/pages/:

Login.jsx: Pagina di autenticazione.

Home.jsx: Dashboard principale dopo il login.

UsersAdmin.jsx: Interfaccia CRUD per la gestione degli utenti.

Vehicles.jsx: Lista dei veicoli (con fetch e dettagli).

VehicleDetail.jsx: Pagina di dettaglio per ciascun veicolo, con informazioni, documenti e grafici.

Warehouse.jsx: Gestione dei pacchi (CRUD per pacchi in magazzino); qui si trovano anche i bottoni per creare rotte e assegnare pacchi ai driver.

src/components/:

Layout.jsx: Template di base con struttura e Navbar.

Navbar.jsx: Barra di navigazione e gestione logout.

RequireAuth.jsx: Componente per proteggere le rotte basato sul token JWT.

ParcelModal.jsx: Modale per creazione e modifica dei pacchi.

src/utils/:

auth.js: Helper per la gestione e decodifica del token JWT.

parcel.js: Funzioni per le chiamate API (fetch, POST, PUT, DELETE) relative ai pacchi.

public/assets/:

File statici come immagini, icone e altri asset visivi.

vite.config.js e tailwind.config.js:

Configurazioni per il bundling e lo styling del progetto.

Dockerfile:

Build del container frontend e deploy dei file statici tramite Nginx.

nginx.conf:

Configurazione per il reverse proxy, che serve l’applicazione come Single Page Application (SPA).

🛠 Tools & Integrazioni
PostgreSQL:

Database gestito in un container con volume persistente (pgdata).

Adminer:

Interfaccia web per l’accesso al database (accessibile su http://localhost:8081).

Credenziali:

Database: logistics

User: logistics_user

Password: strongpass

Prisma ORM:

Gestisce migrazioni, seeding e genera il client per il database.

JWT:

Utilizzato per la sicurezza e l’autenticazione degli utenti.

Docker & docker-compose:

Containerizzazione e orchestrazione di tutti i servizi.

✅ Stato Attuale
Autenticazione: Funzionante, con login e token JWT.

Protezione delle Rotte: Implementata tramite middleware.

Gestione Utenti: CRUD operativa per gli admin.

Gestione Veicoli: Visualizzazione e dettaglio veicoli funzionanti, inclusi documenti e altre relazioni.

Gestione Pacchi (Warehouse): CRUD pacchi implementato; visualizzazione nella pagina "Warehouse".

Seeding del DB: Script di seeding popola il database con 2 admin, 5 veicoli e 10 pacchi.

Containerizzazione: Ambiente Docker configurato con:

auth-api esposto su porta 3000

mini-logistics-app esposto su porta 8080 (via Nginx)

Database PostgreSQL su porta 5433 (host) ma 5432 (container)

Adminer su porta 8081

🚀 Avvio & Comandi Utili
Avvio ambiente completo:
docker compose up --build
Esecuzione migrazioni e seeding:
docker exec -it auth_api sh
npx prisma migrate deploy
npx prisma db seed
exit
Reset totale del DB:

docker compose exec auth_api npx prisma migrate reset
Pulizia completa di Docker (se necessario):
docker system prune -a --volumes --force
Test API (es. per i pacchi):
curl -H "Authorization: Bearer <TOKEN>" http://localhost:3000/api/parcels
🧪 Flusso Utente & Processo
Login: L’utente si autentica via /api/auth/login e riceve un token JWT.

Accesso Protetto: Le rotte protette, come /api/me e /api/vehicles, verificano il token.

Dashboard: Il frontend mostra contenuti differenziati in base al ruolo:

Admin: Gestione utenti, veicoli, e controllo generale.

Driver/Operator: Funzionalità e assegnazioni (in sviluppo).

Magazzino & Rotte:

Warehouse.jsx mostra i pacchi e consente operazioni CRUD.

I bottoni per creare rotte e assegnarle ai driver sono attualmente abilitati solo se viene selezionato un driver; si sta lavorando per separare la creazione della rotta dalla sua assegnazione.

🚀 Roadmap & Prossimi Step (Produzione)
Completamento CRUD Pacchi: Rifinire la pagina "Warehouse" e migliorare il flusso di creazione/assegnazione rotte.

Assegnazione Rotte: Creare endpoint e interfaccia per la creazione di rotte e assegnazione ai driver.

Dettagli e Tracking: Espandere il dettaglio veicoli e rotte, aggiungendo grafici e statistiche.

Backup e Monitoraggio: Automatizzare backup del DB e monitoraggio dei container.

Gestione Ambienti: Separare le configurazioni in .env per sviluppo, staging e produzione.

