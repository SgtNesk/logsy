# Logsy — Checklist Test E2E Manuale

> Da eseguire prima di ogni rilascio in produzione.
> Stima: ~30 minuti se tutto funziona.

## 0. Pre-requisiti

- [ ] Applicazione avviata (`docker compose up -d`)
- [ ] Health check OK: `curl https://logsy.it/health` → `{"status":"healthy","db":"ok","redis":"ok","email":"configured"}`
- [ ] Browser: Chrome/Edge (desktop + DevTools mobile simulation)

---

## 1. Login & Sicurezza

### Admin Panel (logsy.it)

- [ ] Accedi con `admin@logsy.it` → entra nella dashboard
- [ ] Prova login con credenziali sbagliate → "Credenziali non valide"
- [ ] Crea un utente Driver (da Dipendenti o Registrazione) → prova ad accedere al pannello admin → ⚠️ "I driver devono accedere tramite l'app Driver"
- [ ] Logout → torna alla pagina login

### Driver App (driver.logsy.it)

- [ ] Accedi con utente Driver → entra nella lista consegne
- [ ] Logout funziona

---

## 2. Flusso Pacco Completo (Admin)

### 2.1 Crea Pacco
- [ ] Vai a Magazzino → "Nuovo Pacco"
- [ ] Compila: codice, destinatario, indirizzo, città, peso
- [ ] Salva → il pacco compare nella lista con stato `PENDING`

### 2.2 Crea Rotta
- [ ] Vai a Rotte → "Nuova Rotta"
- [ ] Nome, origine, destinazione, seleziona driver
- [ ] Salva → la rotta compare nella lista

### 2.3 Assegna Pacco a Rotta
- [ ] Vai al dettaglio rotta → "Aggiungi Pacco"
- [ ] Seleziona il pacco creato → conferma
- [ ] Il pacco passa a stato `ASSIGNED`

---

## 3. Flusso Driver

### 3.1 Visualizza Consegne
- [ ] Il driver vede il pacco assegnato nella lista
- [ ] Filtro "Da fare" mostra solo pacchi non completati
- [ ] Filtro "Fatte" è vuoto

### 3.2 Scansione QR
- [ ] Premi "📷 Scansiona pacco"
- [ ] La fotocamera si apre (se HTTPS) OPPURE compare l'input manuale
- [ ] Inserisci il codice pacco → ti porta al dettaglio

### 3.3 Conferma Consegna
- [ ] Dal dettaglio pacco, cambia stato a "In Transito"
- [ ] Poi cambia a "Consegnato"
- [ ] Il pacco scompare da "Da fare" e compare in "Fatte"

### 3.4 Rifornimento
- [ ] Vai a ⛽ Rifornimento → seleziona veicolo, inserisci litri e costo
- [ ] Salva → conferma successo

---

## 4. Gestione Flotta (Admin)

### 4.1 Veicoli
- [ ] Crea un veicolo: modello, targa (formato XX000XX), anno, km
- [ ] Il veicolo compare nella lista
- [ ] Clicca → pagina dettaglio con documenti, rifornimenti, manutenzioni

### 4.2 Rifornimenti
- [ ] Vai a Rifornimenti → i rifornimenti del driver compaiono
- [ ] Filtro per data funziona
- [ ] Export CSV funziona

### 4.3 Manutenzioni
- [ ] Crea una manutenzione per un veicolo
- [ ] Compare nella lista con filtri data

### 4.4 Multe
- [ ] Crea una multa → compare nella lista
- [ ] Scarica PDF lettera (📄) → si apre un PDF con i dettagli

---

## 5. Dipendenti (Admin)

- [ ] Crea un dipendente con tutti i campi
- [ ] Compare nella lista con paginazione
- [ ] Accedi al dettaglio → documenti caricabili
- [ ] Carica un documento → il file appare

---

## 6. Impostazioni (Admin)

- [ ] Vai a ⚙️ Impostazioni
- [ ] Tab Azienda: compila ragione sociale, P.IVA, email → Salva
- [ ] Ricarica la pagina → i dati sono ancora lì (persistiti su backend)
- [ ] Tab Utenti: disattiva/riattiva un utente
- [ ] Tab Flotta: le soglie manutenzione/documenti sono visibili
- [ ] Tab Notifiche: le checkbox sono visibili

---

## 7. CSV Import

- [ ] Vai a Magazzino → "📥 CSV"
- [ ] Prepara un file CSV con colonne: code, recipientName, recipientAddress, recipientCity, weight
- [ ] Importa → i pacchi vengono creati

---

## 8. Archivio

- [ ] Un pacco consegnato da >7 giorni viene archiviato automaticamente
- [ ] Vai ad Archivio → il pacco archiviato compare con filtri di ricerca

---

## 9. Dashboard

- [ ] La dashboard mostra statistiche aggiornate
- [ ] I contatori (pacchi, veicoli, consegne oggi) sono coerenti

---

## 10. PWA & Offline

### Admin
- [ ] Apri DevTools → Application → Manifest → nessun errore
- [ ] Service Worker registrato

### Driver
- [ ] Su mobile (o simulazione) → "Aggiungi a Home"
- [ ] L'icona Logsy compare
- [ ] Apri l'app da Home → si carica come app standalone

---

## 11. Health & Monitoring

- [ ] `curl https://logsy.it/health` restituisce:
  ```json
  {"api":"ok","db":"ok","redis":"ok","email":"configured","status":"healthy"}
  ```
- [ ] Se email non configurato: `"email":"not configured"` (non è un errore bloccante)

---

## Post-Test

- [ ] Rimuovi i dati di test se necessario
- [ ] Documenta eventuali bug trovati
- [ ] Se tutto verde: ✅ **Pronto per produzione**
