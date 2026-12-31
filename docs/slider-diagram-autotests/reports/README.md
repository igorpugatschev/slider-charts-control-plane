# Feature audit reports

Этот каталог хранит отчеты отдельных запусков feature audit loop.

Имена файлов:

```text
YYYY-MM-DD-feature-audit-<short-topic>.md
```

Отчет создается, если:

- пользователь запросил отчет;
- цикл обработал failed/flaky/documented-defect сценарий;
- цикл изменил `charts-autotests`;
- цикл выявил blocker или product defect.

Отчеты не должны содержать значения секретов, token-ов, key-файлов, `.env` или `.env.local`.
