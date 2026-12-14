-- Preparamos tres sesiones por día para el primer mes de pruebas.
SET TIME ZONE 'America/Guayaquil';
INSERT INTO horarios (inicio, fin)
SELECT fecha, fecha + interval '1 hour'
FROM (
    SELECT current_date + dia + hora AS fecha
    FROM generate_series(1, 30) AS dias(dia)
    CROSS JOIN (VALUES (time '09:00'), (time '11:00'), (time '15:00')) AS sesiones(hora)
) AS calendario
-- Permite preparar otro mes en una base anterior sin duplicar intervalos.
ON CONFLICT DO NOTHING;
