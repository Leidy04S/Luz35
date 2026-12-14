-- Probamos las reglas en una transacción sin dejar reservas de prueba.
BEGIN;
DO $$
DECLARE
    cliente bigint;
    turno bigint;
    indice text;
BEGIN
    -- Usamos un horario libre y lo bloqueamos durante la prueba.
    SELECT id INTO STRICT turno FROM horarios_disponibles ORDER BY inicio LIMIT 1 FOR UPDATE;
    INSERT INTO usuarios (nombre, correo, password_hash)
    VALUES ('Prueba', 'prueba-' || txid_current() || '@example.invalid', 'sin acceso')
    RETURNING id INTO cliente;

    INSERT INTO reservas (usuario_id, horario_id) VALUES (cliente, turno);
    IF EXISTS (SELECT FROM horarios_disponibles WHERE id = turno) THEN
        RAISE EXCEPTION 'El horario ocupado sigue visible';
    END IF;

    -- El error debe proceder del índice que protege el horario.
    BEGIN
        INSERT INTO reservas (usuario_id, horario_id) VALUES (cliente, turno);
        RAISE EXCEPTION 'Se aceptó una reserva duplicada';
    EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS indice = CONSTRAINT_NAME;
        IF indice <> 'una_activa_por_horario' THEN RAISE; END IF;
        RAISE NOTICE 'Correcto. Se rechazó la segunda reserva activa.';
    END;

    UPDATE reservas SET cancelada_en = now()
    WHERE horario_id = turno AND cancelada_en IS NULL;
    IF NOT EXISTS (SELECT FROM horarios_disponibles WHERE id = turno) THEN
        RAISE EXCEPTION 'El horario no volvió a estar disponible';
    END IF;
    INSERT INTO reservas (usuario_id, horario_id) VALUES (cliente, turno);
    RAISE NOTICE 'Correcto. Se pudo volver a reservar después de cancelar.';
END $$;
ROLLBACK;
