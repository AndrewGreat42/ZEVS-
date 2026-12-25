DO $demo$
DECLARE
  d date := (now() AT TIME ZONE 'Europe/Moscow')::date;
  staff bigint;
  base integer := 700;
  names text[] := ARRAY[
    'Иванова Анна Сергеевна','Петров Максим Андреевич','Соколова Дарья Олеговна',
    'Ким Артём Игоревич','Попова Мария Ильинична','Лебедев Никита Павлович',
    'Орлова Алиса Денисовна','Кузнецов Илья Романович','Смирнова Елена Олеговна',
    'Волков Егор Антонович','Морозова Софья Игоревна','Зайцев Алексей Львович',
    'Фёдорова Полина Игоревна','Громов Денис Олегович','Котова Валерия Ивановна',
    'Никитин Михаил Сергеевич','Беляева Ольга Петровна','Титов Роман Ильич',
    'Васильева Надежда Юрьевна','Егоров Кирилл Дмитриевич','Лазарева Ирина Викторовна',
    'Виноградов Арсений Павлович','Павлова Юлия Алексеевна','Романов Антон Николаевич',
    'Гусева Ева Ивановна','Карпов Олег Максимович','Зорина Ксения Борисовна',
    'Мельников Даниил Андреевич','Королёва Анна Львовна','Денисов Виктор Олегович',
    'Сафонова Вера Ильинична','Белов Ярослав Петрович','Ершова Инна Алексеевна',
    'Андреев Матвей Юрьевич','Лукина Алина Романовна','Грачёв Дмитрий Игоревич'];
  aliases text[] := ARRAY[
    'anna.ivanova','max.petrov','d.sokolova','artem.kim','m.popova','nikita.lebedev',
    'alisa.orlova','ilya.kuznetsov','elena.smirnova','egor.volkov','sofia.morozova','alex.zaytsev',
    'polina.fedorova','denis.gromov','lera.kotova','m.nikitin','olga.belyaeva','roman.titov',
    'n.vasileva','kirill.egorov','irina.lazareva','a.vinogradov','yulia.pavlova','anton.romanov',
    'eva.guseva','oleg.karpov','ksenia.zorina','danil.melnikov','a.koroleva','v.denisov',
    'vera.safonova','yaroslav.belov','inna.ershova','matvey.andreev','alina.lukina','d.grachev'];
  first_new int := 1;
  contact text;
  mobile text;
  people bigint[] := '{}';
  units bigint[] := '{}';
  new_id bigint;
  kind int;
  b record;
BEGIN
  SET LOCAL lock_timeout = '5s';
  PERFORM pg_advisory_xact_lock(711298401);
  -- Маркер существует только в демобазе. Удаление гостя не запускает повторный импорт.
  CREATE TABLE IF NOT EXISTS zevs_demo_imports (version int PRIMARY KEY);
  INSERT INTO zevs_demo_imports VALUES (2) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  UPDATE employees SET display_name = 'Марина Воронова', email = 'm.voronova@hotel.example', phone = '+78126481927'
    WHERE username='demo-admin' AND display_name=username AND email='' AND phone='';
  UPDATE employees SET display_name = 'Алексей Логинов', email = 'a.loginov@hotel.example', phone = '+78126481935'
    WHERE username='demo-desk' AND display_name=username AND email='' AND phone='';

  IF EXISTS (SELECT FROM guests WHERE email ~ '^guest([1-9]|1[0-2])@defense[.]zevs[.]invalid$'
             OR phone BETWEEN '+70000004556' AND '+70000004567') THEN
    first_new := 13;
  END IF;
  SELECT id INTO staff FROM employees WHERE username='demo-admin' AND role='ADMIN';
  IF staff IS NULL THEN
    RAISE EXCEPTION 'Demo administrator not found.';
  END IF;

  -- Если этаж занят, используем другой диапазон номеров.
  WHILE EXISTS (SELECT FROM rooms WHERE number IN
    (SELECT (base+n)::text FROM generate_series(first_new,36) n)) LOOP
    base := base+100;
  END LOOP;
  FOR i IN 1..36 LOOP
    contact := aliases[i] || (ARRAY['@mail.example','@inbox.example','@post.example'])[1+i%3];
    mobile := (ARRAY['+7911','+7921','+7950','+7981','+7904','+7931'])[1+i%6]
              || (1000000 + (i*735391+3187421)%9000000)::text;
    IF i < first_new THEN
      UPDATE guests SET email=contact,
        phone=CASE WHEN phone='+7000000'||(4555+i)::text THEN mobile ELSE phone END
      WHERE email='guest'||i||'@defense.zevs.invalid' AND full_name=names[i]
        AND NOT EXISTS (SELECT FROM customer_accounts WHERE guest_id=guests.id);
      CONTINUE;
    END IF;
    kind := 1+(i-1)%3;
    INSERT INTO rooms(number,category,capacity,price_per_night)
    VALUES ((base+i)::text,(ARRAY['Стандарт','Комфорт','Люкс'])[kind],
            kind,(ARRAY[3500,4700,8400])[kind]) RETURNING id INTO new_id;
    units[i] := new_id;
    INSERT INTO guests(full_name,phone,email)
    VALUES (names[i],mobile,contact)
    RETURNING id INTO new_id;
    people[i] := new_id;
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
  ) AS t(unit_no,person_no,arrival,departure,state)
  WHERE first_new=1
  UNION ALL
  SELECT n,n,offset_days,offset_days+3+n%3,state FROM (VALUES
    (13,-2,'CHECKED_IN'),(14,-1,'CHECKED_IN'),(15,0,'CONFIRMED'),(16,0,'PENDING'),
    (17,2,'CONFIRMED'),(18,3,'PENDING'),(19,5,'CONFIRMED'),(20,-7,'CHECKED_OUT'),
    (21,-8,'CHECKED_OUT'),(22,1,'CANCELLED'),(23,1,'PENDING'),(24,7,'CONFIRMED'),
    (25,9,'PENDING'),(26,0,'CONFIRMED'),(27,-1,'CHECKED_IN'),(28,4,'CONFIRMED'),
    (29,2,'PENDING'),(30,-9,'CHECKED_OUT'),(31,0,'PENDING'),(32,12,'CONFIRMED')
  ) AS extra(n,offset_days,state) LOOP
    INSERT INTO bookings(room_id,guest_id,created_by,check_in,check_out,status,
                         nightly_rate,total_amount,created_at)
    SELECT id,people[b.person_no],staff,d+b.arrival,d+b.departure,b.state,
           price_per_night,price_per_night*(b.departure-b.arrival),
           now()+(least(0,b.arrival)-2)*interval '1 day'
    FROM rooms WHERE id=units[b.unit_no];
  END LOOP;
  IF first_new=1 THEN
    INSERT INTO room_blocks(room_id,created_by,check_in,check_out,reason) VALUES
    (units[12],staff,d-1,d+2,'Ремонт системы кондиционирования'),
    (units[10],staff,d+3,d+5,'Плановая замена сантехники');
  END IF;
  INSERT INTO room_blocks(room_id,created_by,check_in,check_out,reason) VALUES
    (units[33],staff,d,d+2,'Покраска стен'),
    (units[34],staff,d+4,d+6,'Обновление мебели');
END;
$demo$;
