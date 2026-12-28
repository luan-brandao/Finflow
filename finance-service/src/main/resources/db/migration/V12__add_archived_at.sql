ALTER TABLE categories ADD COLUMN archived_at TIMESTAMP;
ALTER TABLE cards ADD COLUMN archived_at TIMESTAMP;
ALTER TABLE goals ADD COLUMN archived_at TIMESTAMP;

INSERT INTO categories (id, name, user_id, is_default, archived_at)
SELECT DISTINCT t.category_id,
       'Categoria removida ' || LEFT(t.category_id::text, 8),
       t.user_id,
       FALSE,
       CURRENT_TIMESTAMP
FROM transactions t
LEFT JOIN categories c ON c.id = t.category_id
WHERE c.id IS NULL;

INSERT INTO goals (id, user_id, title, target_amount, current_amount, target_date, created_at, archived_at)
SELECT t.goal_id,
       t.user_id,
       'Meta removida ' || LEFT(t.goal_id::text, 8),
       GREATEST(SUM(CASE WHEN t.type = 'INCOME' THEN t.amount ELSE -t.amount END), 0),
       GREATEST(SUM(CASE WHEN t.type = 'INCOME' THEN t.amount ELSE -t.amount END), 0),
       MAX(t.date),
       MIN(t.created_at),
       CURRENT_TIMESTAMP
FROM transactions t
LEFT JOIN goals g ON g.id = t.goal_id
WHERE t.goal_id IS NOT NULL AND g.id IS NULL
GROUP BY t.goal_id, t.user_id;

ALTER TABLE transactions
    ADD CONSTRAINT fk_transactions_category_id
        FOREIGN KEY (category_id)
        REFERENCES categories(id);

ALTER TABLE transactions
    ADD CONSTRAINT fk_transactions_goal_id
        FOREIGN KEY (goal_id)
        REFERENCES goals(id);
