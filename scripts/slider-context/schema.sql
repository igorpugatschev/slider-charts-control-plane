-- slider-diagram-context store, schema v1
-- Единое локальное хранилище версий источников, требований и evidence.
-- Содержимое адресуется хешем; item — устойчивая единица знания внутри scope.

PRAGMA user_version = 1;

-- 1. Служебные сведения о хранилище (store identity, версия схемы).
CREATE TABLE IF NOT EXISTS metadata (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- 2. Content-addressed содержимое. Дубликаты текста не хранятся дважды.
CREATE TABLE IF NOT EXISTS contents (
  content_sha256 TEXT PRIMARY KEY,
  text           TEXT NOT NULL,
  byte_size      INTEGER NOT NULL,
  created_at     TEXT NOT NULL
);

-- 3. Устойчивая единица знания внутри scope.
CREATE TABLE IF NOT EXISTS items (
  item_id    TEXT PRIMARY KEY,
  kind       TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 4. Ревизии элемента. ordinal растёт только внутри item.
CREATE TABLE IF NOT EXISTS revisions (
  revision_id     INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id         TEXT NOT NULL REFERENCES items(item_id),
  ordinal         INTEGER NOT NULL,
  content_sha256  TEXT NOT NULL REFERENCES contents(content_sha256),
  metadata_sha256 TEXT NOT NULL,
  provenance      TEXT NOT NULL,
  created_at      TEXT NOT NULL,
  UNIQUE (item_id, ordinal)
);

-- 5. Scope — область задачи, функции, релиза или хоста.
CREATE TABLE IF NOT EXISTS scopes (
  scope_id   TEXT PRIMARY KEY,
  revision   INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

-- 6. Привязка элемента к scope.
CREATE TABLE IF NOT EXISTS scope_items (
  scope_id TEXT NOT NULL REFERENCES scopes(scope_id),
  item_id  TEXT NOT NULL REFERENCES items(item_id),
  PRIMARY KEY (scope_id, item_id)
);

-- 7. Источники: последняя успешная проверка и текущий gap.
CREATE TABLE IF NOT EXISTS sources (
  source_id            TEXT PRIMARY KEY,
  scope_id             TEXT NOT NULL REFERENCES scopes(scope_id),
  kind                 TEXT NOT NULL,
  gap                  TEXT,
  latest_attempt_id    TEXT,
  last_successful_check TEXT,
  content_fetched_at   TEXT,
  updated_at           TEXT NOT NULL
);

-- 8. Попытки обновления источника: фиксируются до сетевого чтения.
CREATE TABLE IF NOT EXISTS fetch_attempts (
  attempt_id       TEXT PRIMARY KEY,
  source_id        TEXT NOT NULL REFERENCES sources(source_id),
  status           TEXT NOT NULL,
  based_on_revision INTEGER,
  revision_id      INTEGER,
  gap              TEXT,
  started_at       TEXT NOT NULL,
  finished_at      TEXT
);

-- 9. Снимок закрепляет конкретные ревизии и не меняется после создания.
CREATE TABLE IF NOT EXISTS snapshots (
  snapshot_id    TEXT PRIMARY KEY,
  scope_id       TEXT NOT NULL REFERENCES scopes(scope_id),
  scope_revision INTEGER NOT NULL,
  store_id       TEXT NOT NULL,
  created_at     TEXT NOT NULL
);

-- 10. Состав снимка: item → закреплённая ревизия.
CREATE TABLE IF NOT EXISTS snapshot_items (
  snapshot_id TEXT NOT NULL REFERENCES snapshots(snapshot_id),
  item_id     TEXT NOT NULL REFERENCES items(item_id),
  revision_id INTEGER NOT NULL REFERENCES revisions(revision_id),
  PRIMARY KEY (snapshot_id, item_id)
);

-- 11. Типизированные связи между элементами.
CREATE TABLE IF NOT EXISTS relations (
  relation_id TEXT PRIMARY KEY,
  from_item   TEXT NOT NULL REFERENCES items(item_id),
  to_item     TEXT NOT NULL REFERENCES items(item_id),
  kind        TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

-- 12. Наблюдение связи с provenance и ревизией-основанием.
CREATE TABLE IF NOT EXISTS relation_observations (
  observation_id TEXT PRIMARY KEY,
  relation_id    TEXT NOT NULL REFERENCES relations(relation_id),
  revision_id    INTEGER NOT NULL REFERENCES revisions(revision_id),
  provenance     TEXT NOT NULL,
  created_at     TEXT NOT NULL
);

-- 13. Этап работы агента (context-review, product-testing и т.д.).
CREATE TABLE IF NOT EXISTS stage_runs (
  run_id          TEXT PRIMARY KEY,
  scope_id        TEXT NOT NULL REFERENCES scopes(scope_id),
  phase           TEXT NOT NULL,
  status          TEXT NOT NULL,
  snapshot_id     TEXT NOT NULL REFERENCES snapshots(snapshot_id),
  obligations     TEXT NOT NULL,
  checkpoint      TEXT,
  next_action     TEXT,
  resume_trigger  TEXT,
  review_required INTEGER NOT NULL DEFAULT 0,
  started_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

-- 14. Evidence этапа: только revision_id из закреплённого снимка.
CREATE TABLE IF NOT EXISTS stage_evidence (
  run_id      TEXT NOT NULL REFERENCES stage_runs(run_id),
  evidence_id TEXT NOT NULL,
  revision_id INTEGER NOT NULL REFERENCES revisions(revision_id),
  created_at  TEXT NOT NULL,
  PRIMARY KEY (run_id, evidence_id)
);

-- 15. Журнал событий хранилища.
CREATE TABLE IF NOT EXISTS events (
  event_id       TEXT PRIMARY KEY,
  operation_id   TEXT NOT NULL,
  session_id     TEXT NOT NULL,
  action         TEXT NOT NULL,
  revision       INTEGER NOT NULL,
  payload_sha256 TEXT NOT NULL,
  created_at     TEXT NOT NULL
);

-- 16. Outbox для доставки ссылок в telemetry без копирования содержимого.
CREATE TABLE IF NOT EXISTS outbox (
  event_id     TEXT PRIMARY KEY REFERENCES events(event_id),
  delivered_at TEXT
);

-- 17. Идемпотентность: повтор operationId с тем же payload отдаёт прежний receipt.
CREATE TABLE IF NOT EXISTS operations (
  operation_id TEXT PRIMARY KEY,
  action       TEXT NOT NULL,
  request_sha256 TEXT NOT NULL,
  receipt      TEXT NOT NULL,
  created_at   TEXT NOT NULL
);

-- 18. Blob-содержимое вложений, адресуемое хешем.
CREATE TABLE IF NOT EXISTS blobs (
  blob_sha256 TEXT PRIMARY KEY,
  byte_size   INTEGER NOT NULL,
  media_type  TEXT,
  created_at  TEXT NOT NULL
);

-- 19. Привязка blob к ревизии.
CREATE TABLE IF NOT EXISTS revision_blobs (
  revision_id INTEGER NOT NULL REFERENCES revisions(revision_id),
  blob_sha256 TEXT NOT NULL REFERENCES blobs(blob_sha256),
  PRIMARY KEY (revision_id, blob_sha256)
);

-- 20. Квитанции чтения: доказательство, что источник был прочитан.
CREATE TABLE IF NOT EXISTS read_receipts (
  receipt_id   TEXT PRIMARY KEY,
  operation_id TEXT NOT NULL,
  item_id      TEXT NOT NULL,
  revision_id  INTEGER NOT NULL,
  created_at   TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS revisions_item_idx ON revisions(item_id, ordinal);
CREATE INDEX IF NOT EXISTS scope_items_item_idx ON scope_items(item_id);
CREATE INDEX IF NOT EXISTS events_operation_idx ON events(operation_id);
CREATE INDEX IF NOT EXISTS snapshots_scope_idx ON snapshots(scope_id, created_at);
