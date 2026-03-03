# 🚛 Logsy — Guida per i Tester

## Accesso

| Ruolo | URL | Email | Password |
|-------|-----|-------|----------|
| **Admin** | http://logsy.it | `admin@logsy.it` | `Admin@Logsy2025!` |
| **Dispatcher** | http://logsy.it | `giulia.neri@logsy.it` | `Dispatcher@2025!` |
| **Driver** (mobile) | http://logsy.it/driver | `marco.rossi@logsy.it` | `Driver@Logsy2025!` |

> La sessione dura **8 ore**. Se scade, basta rifare login.

---

## Cosa Testare

### 1. Dashboard (Admin/Dispatcher)
- [ ] KPI visibili (pacchi oggi, in transito, completati)
- [ ] Grafico andamento settimanale
- [ ] Notifiche in tempo reale (campanella in alto a destra)

### 2. Gestione Pacchi
- [ ] Creare pacco: **Pacchi → + Nuovo Pacco** → compilare destinatario, indirizzo, peso
- [ ] Modificare pacco: cliccare su un pacco → modifica
- [ ] Assegnare pacco a rotta: dalla lista pacchi, trascina o assegna
- [ ] Tracking pubblico: copiare il codice tracking → aprire `http://logsy.it/tracking/<CODICE>`

### 3. Gestione Rotte
- [ ] Creare rotta: **Rotte → + Nuova Rotta** → origine/destinazione, selezionare driver e veicolo
- [ ] Assegnare pacchi alla rotta
- [ ] Cambiare stato: planned → assigned → in_transit → completed

### 4. Veicoli
- [ ] Lista veicoli con stato (disponibile/in uso/manutenzione)
- [ ] Dettaglio veicolo: documenti, refuel, manutenzioni
- [ ] Caricare documento: Dettaglio veicolo → **Carica Documento**
- [ ] Verificare **Scadenzario**: alcuni veicoli hanno scadenze passate (icona rossa)

### 5. Dipendenti
- [ ] Lista dipendenti con ruolo e badge
- [ ] Dettaglio dipendente: documenti, contratto
- [ ] Caricare documento dipendente

### 6. Rifornimenti
- [ ] Inserire rifornimento: selezionare veicolo, litri, costo, km
- [ ] Verificare calcolo €/litro e consumo medio

### 7. Manutenzioni
- [ ] Inserire manutenzione: veicolo, tipo (ordinaria/straordinaria), costo, data
- [ ] Verificare storico manutenzioni nel dettaglio veicolo

### 8. Multe
- [ ] Inserire multa: veicolo, driver, importo, data infrazione
- [ ] Verificare associazione veicolo/driver

### 9. Report
- [ ] Generare report: selezionare periodo → verificare dati export
- [ ] Archivio consegne completate

### 10. Scadenzario
- [ ] Verificare lista scadenze (assicurazioni, revisioni, bollo)
- [ ] Filtro per stato: scadute / in scadenza / OK
- [ ] Le scadenze rosse sono quelle già scadute (3 veicoli nel seed)

### 11. App Driver (Mobile)
- [ ] Login da `http://logsy.it/driver` su telefono
- [ ] Visualizzare consegne assegnate ("Le mie consegne")
- [ ] Cambiare stato pacco: ritirato → in consegna → consegnato
- [ ] Notifiche push (se permesse dal browser)

### 12. Audit Log (solo Admin)
- [ ] Verificare log azioni: login, creazione pacchi, modifiche

---

## Dati di Test Precaricati

| Tipo | Quantità | Note |
|------|----------|------|
| Utenti | 13 | 2 admin, 3 dispatcher, 7 driver, 1 magazziniere |
| Veicoli | 12 | Furgoni italiani reali; 3 con scadenze passate |
| Pacchi | 60 | Mix di stati: consegnati, in transito, da assegnare |
| Rotte | 13 | 8 completate, 2 in transito, 1 assegnata, 2 pianificate |
| Rifornimenti | ~30 | Dati realistici ultimi 30 giorni |
| Manutenzioni | ~20 | Mix ordinarie e straordinarie |

---

## Segnalazione Bug

Quando trovi un problema, invia una nota con:
1. **Dove**: quale pagina/sezione
2. **Cosa hai fatto**: passi per riprodurre
3. **Cosa ti aspettavi** vs **cosa è successo**
4. **Screenshot** se possibile (su mobile: tenere premuto il tasto accensione + volume giù)

---

## Note Tecniche
- Browser consigliati: Chrome, Safari, Firefox (ultimi 2 anni)
- L'app driver è una PWA: su Android Chrome puoi "Aggiungi a schermata Home"
- Le notifiche in tempo reale funzionano via WebSocket
- I dati sono di test e possono essere resettati
