INSERT INTO employees (username, password_hash, role)
VALUES
    ('demo_admin', '$2a$10$/7uDXNw4J.6KiypxStx.t.16fQe..Bd3rAQpFg5BQh7K1kf42A1fK', 'ADMIN'),
    ('demo_receptionist', '$2a$10$6coHkbeuai/pAH9ablwcQObFuskFyDPgwaSKKCMZxeyAZPKghG5zW', 'RECEPTIONIST')
ON CONFLICT (username) DO NOTHING;