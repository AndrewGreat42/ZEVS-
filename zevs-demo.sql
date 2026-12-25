-- Только для локальной учебной базы ZEVS после запуска backend.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $demo$
DECLARE
  d date := (now() AT TIME ZONE 'Europe/Moscow')::date;
  staff bigint;
  base integer := 700;
  names text[] := ARRAY[
    'Иванова Анна Сергеевна','Петров Максим Андреевич','Соколова Дарья Олеговна',
    'Ким Артём Игоревич','Попова Мария Ильинична','Лебедев Никита Павлович',
    'Орлова Алиса Денисовна','Кузнецов Илья Романович','Смирнова Елена Олеговна',
    'Волков Егор Антонович','Морозова Софья Игоревна','Зайцев Алексей Львович'];
  people bigint[] := '{}';
  units bigint[] := '{}';
  new_id bigint;
  kind int;
  b record;
BEGIN
  PERFORM pg_advisory_xact_lock(711298401);
  IF EXISTS (SELECT FROM guests WHERE email LIKE 'guest%@defense.zevs.invalid') THEN
    RAISE NOTICE 'ZEVS demo already loaded. No changes.';
    RETURN;
  END IF;
  SELECT id INTO staff FROM employees WHERE active AND role='ADMIN' ORDER BY id LIMIT 1;
  IF staff IS NULL THEN
    RAISE EXCEPTION 'Start ZEVS with an administrator first.';
  END IF;

  -- Если этаж занят, используем другой диапазон номеров.
  WHILE EXISTS (SELECT FROM rooms WHERE number IN
    (SELECT (base+n)::text FROM generate_series(1,12) n)) LOOP
    base := base+100;
  END LOOP;
  FOR i IN 1..12 LOOP
    kind := 1+(i-1)%3;
    INSERT INTO rooms(number,category,capacity,price_per_night)
    VALUES ((base+i)::text,(ARRAY['Стандарт','Комфорт','Люкс'])[kind],
            kind,(ARRAY[3500,4700,8400])[kind]) RETURNING id INTO new_id;
    units := array_append(units,new_id);
    INSERT INTO guests(full_name,phone,email)
    VALUES (names[i],'+7000000'||(4555+i)::text,'guest'||i||'@defense.zevs.invalid')
    RETURNING id INTO new_id;
    people := array_append(people,new_id);
  END LOOP;

  -- Номер, гость, смещения заезда и выезда в днях, статус.
  FOR b IN SELECT * FROM (VALUES
    (1,1,0,3,'CONFIRMED'), (2,2,-2,1,'CHECKED_IN'),
    (3,3,-3,2,'CHECKED_IN'), (4,4,-2,0,'CHECKED_IN'),
    (5,5,0,2,'PENDING'), (6,6,-1,3,'CHECKED_IN'),
    (7,7,1,4,'CONFIRMED'), (8,8,3,5,'PENDING'),
    (9,9,0,3,'CANCELLED'), (10,10,-5,-2,'CHECKED_OUT'),
    (11,11,-4,0,'CHECKED_OUT'), (12,12,6,9,'CONFIRMED'),
    (1,8,-7,-3,'CHECKED_OUT'), (2,1,-10,-8,'CHECKED_OUT'),
    (4,10,0,1,'CONFIRMED'), (3,7,-8,-5,'CHECKED_OUT')
  ) AS t(unit_no,person_no,arrival,departure,state) LOOP
    INSERT INTO bookings(room_id,guest_id,created_by,check_in,check_out,status,
                         nightly_rate,total_amount,created_at)
    SELECT id,people[b.person_no],staff,d+b.arrival,d+b.departure,b.state,
           price_per_night,price_per_night*(b.departure-b.arrival),
           now()+(least(0,b.arrival)-2)*interval '1 day'
    FROM rooms WHERE id=units[b.unit_no];
  END LOOP;
  INSERT INTO room_blocks(room_id,created_by,check_in,check_out,reason) VALUES
    (units[12],staff,d-1,d+2,'Ремонт системы кондиционирования'),
    (units[10],staff,d+3,d+5,'Плановая замена сантехники');
  RAISE NOTICE 'ZEVS demo loaded for %. Rooms % to %.',d,base+1,base+12;
END;
$demo$;
COMMIT;
