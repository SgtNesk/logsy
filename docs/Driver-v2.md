# Logsy Driver 2.0 · Report di collaudo

**Decisione consigliata — approvare la prova interna con dati fittizi.** La messa in produzione richiede ancora un giro reale di collaudo su dispositivo e un test con API e database collegati.

## Cosa cambia per chi consegna

1. Il corriere trova Rotta, Lista, Scanner, Riepilogo e Profilo. La mappa resta nel menu laterale.
2. Sceglie la fermata, conferma il ritiro e avvia il trasporto. Con GPS e Mapbox configurati può consultare distanza prevista e indicazioni. Google Maps resta disponibile.
3. A veicolo fermo scorre su “Ho parcheggiato”. Può leggere il QR di tracking o digitare il codice. Il pacco sbagliato blocca la firma.
4. Acquisisce foto entro 5 MB e firma. Il GPS è facoltativo. La conferma finale a scorrimento era già presente ed è stata rivista.
5. Il server ricontrolla assegnazione, stato, codice, presenza delle immagini e data del parcheggio. Il codice manuale rimane ammesso. Questi controlli non attestano la presenza fisica sul posto.
6. In caso di impedimento registra il motivo. Il reso si conferma separatamente. Dopo un esito registrato la prossima fermata viene proposta in ordine di rotta e si apre dopo 4,5 secondi se disponibile.

## Quando manca la rete

Dopo un primo accesso online la lista locale è utilizzabile per 24 ore. Per pacchi già in transito la prova resta in IndexedDB e l’app riprova al ritorno della rete, alla riapertura o dal riepilogo. Un errore richiede verifica prima di rimuovere la copia. Ritiro, avvio trasporto, problemi e resi richiedono rete. Non cancellare i dati del browser con prove in attesa. I dati locali sono separati per utente, persistono dopo il logout e non hanno cifratura applicativa. Usare dispositivi dedicati e definire una politica di cancellazione prima del pilota reale.

## Evidenze e limiti

- Base Git 0ac4841 del ramo operativo di novembre. Nessuna migrazione di schema. Aggiornare insieme API e client perché il vecchio client non invia codice e parcheggio.
- Build Vite riuscita. Ripristinata la dipendenza Mapbox nel lockfile. 13 test Node superati su transizioni e prova di consegna.
- Chromium 390 × 844 con API simulate, codice digitato e foto di esempio. Verificati errore sul tentativo fallito, salvataggio senza rete e recupero dopo ricarica.
- Il riepilogo conta i pacchi assegnati su tutte le rotte. La produttività usa il turno avviato dal profilo. Mancano chilometri effettivi e traduzione completa delle nuove schermate.
- La guida usa la distanza in linea d’aria dalla manovra per avanzare. Il ricalcolo è manuale. Non sono state verificate precisione su strada, fotocamera fisica e sincronizzazione con un server reale.

## Prova prima del rilascio

Eseguire npm ci e npm run build in driver-mobile con VITE_MAPBOX_TOKEN configurato. Eseguire node --test tests/*.js in auth-api. Servire la PWA via HTTPS. Usare due driver e pacchi fittizi. Verificare che un pacco di un altro autista venga respinto. Scansionare etichette giuste e sbagliate, completare una consegna offline e ripristinare la rete. Verificare un solo aggiornamento in database, immagini disponibili e coda vuota. Simulare una riassegnazione e un reso. Ripetere su Android e iPhone. Per tornare indietro svuotare prima le code tramite sincronizzazione e ripristinare insieme client e server precedenti.
