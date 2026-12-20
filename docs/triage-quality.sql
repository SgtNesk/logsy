-- PostgreSQL. Controlli aggregati su una copia di prova.
-- Interpretare ogni indicatore prima di decidere eventuali rettifiche.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
WITH counts (indicator, quantity) AS (
  SELECT 'totale_pacchi', count(*) FROM "Parcel"
  UNION ALL SELECT 'totale_rotte', count(*) FROM "Route"
  UNION ALL SELECT 'totale_lettere_di_vettura', count(*) FROM "Waybill"
  UNION ALL SELECT 'totale_notifiche', count(*) FROM "Notification"
  UNION ALL SELECT 'assegnati_senza_lettera', count(*) FROM "Parcel"
    WHERE status IN ('ASSIGNED','IN_TRANSIT','PICKED_UP') AND "waybillId" IS NULL
  UNION ALL SELECT 'in_attesa_con_lettera', count(*) FROM "Parcel"
    WHERE status = 'PENDING' AND "waybillId" IS NOT NULL
  UNION ALL SELECT 'consegnati_senza_data', count(*) FROM "Parcel"
    WHERE status = 'DELIVERED' AND "deliveredAt" IS NULL
  UNION ALL SELECT 'data_consegna_con_stato_incompatibile', count(*) FROM "Parcel"
    WHERE status NOT IN ('DELIVERED','ARCHIVED') AND "deliveredAt" IS NOT NULL
  UNION ALL SELECT 'consegne_future_o_prima_della_creazione', count(*) FROM "Parcel"
    WHERE "deliveredAt" > CURRENT_TIMESTAMP AT TIME ZONE 'UTC' OR "deliveredAt" < "createdAt"
  UNION ALL SELECT 'data_arrivo_prima_della_partenza', count(*) FROM "Route"
    WHERE arrival_time < departure_time
  UNION ALL SELECT 'rotte_attive_senza_autista', count(*) FROM "Route"
    WHERE status IN ('assigned','in_transit') AND "driverId" IS NULL
  UNION ALL SELECT 'rotte_chiuse_con_pacchi_aperti', count(DISTINCT r.id) FROM "Route" r
    JOIN "Waybill" w ON w."routeId" = r.id JOIN "Parcel" p ON w.id = p."waybillId"
    WHERE r.status = 'completed' AND p.status NOT IN ('DELIVERED','RETURNED','ARCHIVED')
  UNION ALL SELECT 'rotte_chiuse_vuote', count(*) FROM "Route" r
    WHERE r.status = 'completed' AND NOT EXISTS (
      SELECT 1 FROM "Waybill" w JOIN "Parcel" p ON w.id = p."waybillId" WHERE w."routeId" = r.id)
  UNION ALL SELECT 'pacchi_con_peso_o_quantita_non_positivi', count(*) FROM "Parcel"
    WHERE weight <= 0 OR quantity <= 0
)
SELECT indicator, quantity FROM counts ORDER BY indicator;
ROLLBACK;
