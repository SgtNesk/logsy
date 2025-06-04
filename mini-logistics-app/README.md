aggiornamenti: 
# 1. Ferma e rimuovi tutto
docker compose down -v

# 2. Ricostruisci le immagini da zero (senza cache)
docker compose build --no-cache

# 3. Avvia i container
docker compose up -d

# 4. Entra nel container backend
docker exec -it auth_api sh

# 5. Esegui migrate (se schema è aggiornato)
npx prisma migrate deploy

# 6. Verifica o ripeti seed
npx prisma db seed
exit
=================================================
rebuild hard

 # Ferma e rimuove tutti i container, volumi e network orfani del progetto
 docker compose down -v --remove-orphans
 # Ricostruisci le immagini senza usare la cache
 docker compose build --no-cache
 # Avvia tutti i container in modalità distaccata
 docker compose up -d

 ==============================================

 per la nuova impostazione potrebbe servire anche 

 npx prisma migrate dev --name make-vehicle-optional

 o da adminer 
 ALTER TABLE "Route" ALTER COLUMN "vehicleId" DROP NOT NULL;

========================
Email: admin@logistics.com

Password: strongpassword123

