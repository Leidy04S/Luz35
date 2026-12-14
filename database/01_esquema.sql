-- Un solo estudio recibe a una persona por intervalo.
CREATE TABLE usuarios (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre text NOT NULL,
    correo text NOT NULL UNIQUE,
    password_hash text NOT NULL,
    rol text NOT NULL DEFAULT 'cliente' CHECK (rol IN ('cliente', 'admin'))
);

-- Los intervalos contiguos se permiten, pero no pueden solaparse.
CREATE TABLE horarios (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    inicio timestamptz NOT NULL,
    fin timestamptz NOT NULL,
    CHECK (fin > inicio),
    EXCLUDE USING gist (tstzrange(inicio, fin, '[)') WITH &&)
);

-- La reserva conserva su historial cuando se cancela.
CREATE TABLE reservas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id bigint NOT NULL REFERENCES usuarios(id),
    horario_id bigint NOT NULL REFERENCES horarios(id),
    creada_en timestamptz NOT NULL DEFAULT now(),
    cancelada_en timestamptz CHECK (cancelada_en >= creada_en)
);

-- EXPO-10 [ACID - Consistencia] Solo las reservas activas ocupan el horario.
-- Si Ana reserva, el índice impide que Luis reserve el mismo horario. Cuando Ana cancela,
-- cancelada_en recibe una fecha y su fila sale del índice. El historial se conserva.
CREATE UNIQUE INDEX una_activa_por_horario ON reservas (horario_id)
    WHERE cancelada_en IS NULL;

-- Calculamos la disponibilidad para evitar dos versiones del mismo dato.
CREATE VIEW horarios_disponibles AS
SELECT h.* FROM horarios h
WHERE h.inicio > now() AND NOT EXISTS (
    SELECT 1 FROM reservas r
    WHERE r.horario_id = h.id AND r.cancelada_en IS NULL
);
