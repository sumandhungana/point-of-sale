-- =============================================================================
-- Income / Expense → Cashbook link (financemanagement)
--
-- income_entries, expense_entries and cashbook_entries are created by Micronaut
-- schema-generate on startup (package com.puff.tech.financemanagement.repository).
-- schema-generate never alters an existing table, so databases that already have
-- cashbook_entries need this patch. Safe to re-run.
--
--   1. adds cashbook_entries.source_type / source_id / source_entry_no
--   2. unique index so one income/expense maps to at most one cashbook row
--   3. backfills a cashbook row for every existing income / expense entry
-- =============================================================================

DO $$
BEGIN
    IF to_regclass('public.cashbook_entries') IS NULL THEN
        RAISE NOTICE 'cashbook_entries does not exist yet; start the backend once so schema-generate creates it, then re-run this patch.';
        RETURN;
    END IF;

    ALTER TABLE cashbook_entries ADD COLUMN IF NOT EXISTS source_type     VARCHAR(20);
    ALTER TABLE cashbook_entries ADD COLUMN IF NOT EXISTS source_id       BIGINT;
    ALTER TABLE cashbook_entries ADD COLUMN IF NOT EXISTS source_entry_no VARCHAR(255);

    CREATE UNIQUE INDEX IF NOT EXISTS ux_cashbook_entries_source
        ON cashbook_entries (source_type, source_id)
        WHERE source_id IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_cashbook_entries_member_id ON cashbook_entries (member_id);

    IF to_regclass('public.income_entries') IS NULL OR to_regclass('public.expense_entries') IS NULL THEN
        RETURN;
    END IF;

    WITH src AS (
        SELECT 'INCOME' AS source_type, 0 AS src_order, i.id, i.member_id, i.entry_no, i.entry_date,
               i.category_id, i.category_name, i.party_name, i.payment_mode, i.amount, i.direction,
               i.remarks, i.created_by, i.created_at, i.updated_by, i.updated_at
        FROM income_entries i
        WHERE NOT EXISTS (SELECT 1 FROM cashbook_entries c WHERE c.source_type = 'INCOME' AND c.source_id = i.id)
        UNION ALL
        SELECT 'EXPENSE', 1, e.id, e.member_id, e.entry_no, e.entry_date,
               e.category_id, e.category_name, e.party_name, e.payment_mode, e.amount, e.direction,
               e.remarks, e.created_by, e.created_at, e.updated_by, e.updated_at
        FROM expense_entries e
        WHERE NOT EXISTS (SELECT 1 FROM cashbook_entries c WHERE c.source_type = 'EXPENSE' AND c.source_id = e.id)
    ),
    maxes AS (
        SELECT member_id, MAX(seq_no) AS max_seq FROM cashbook_entries GROUP BY member_id
    ),
    numbered AS (
        SELECT src.*,
               COALESCE(maxes.max_seq, 0)
                   + ROW_NUMBER() OVER (PARTITION BY src.member_id
                                        ORDER BY src.entry_date, src.created_at, src.src_order, src.id) AS new_seq
        FROM src
        LEFT JOIN maxes ON maxes.member_id = src.member_id
    )
    INSERT INTO cashbook_entries (member_id, seq_no, entry_no, entry_date, category_id, category_name,
                                  party_name, payment_mode, amount, direction, remarks,
                                  created_by, created_at, updated_by, updated_at,
                                  source_type, source_id, source_entry_no)
    SELECT member_id, new_seq, 'CB-' || LPAD(new_seq::text, 4, '0'), entry_date, category_id, category_name,
           party_name, payment_mode, amount, direction, remarks,
           created_by, COALESCE(created_at, now()), updated_by, COALESCE(updated_at, now()),
           source_type, id, entry_no
    FROM numbered;
END $$;
