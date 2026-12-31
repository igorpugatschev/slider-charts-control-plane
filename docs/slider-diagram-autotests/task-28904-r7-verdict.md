# 28904 «ДИАГРАММЫ. Ошибка в условном форматирвании»

08.10.2026. **FAIL установленного Р‑7 payload**. Связь с28554 подтверждена
основным чатом1040994 и ответом разработчика в28904 о будущей сборке в28554.
Это уже существующая карточка, агент новых дочерних задач не создавал.

| Проверено | Статус |
| --- | --- |
| Собственный XML: sqrefB2, dxfRED, baseGREEN, valid numeric operands | PASS |
| Положительный lessThan5,4.999; native import/table/chartRED | PASS |
| Native изменение4.999→5, numeric model5/соседи7/8 | PASS |
| Сброс на исходныйGREEN при false | FAIL, CF-003: table/chartRED |
| Импорт notEqual5 при4.999 | FAIL, CF-002: rules0/GREEN |
| Импорт notBetween4/6 при3.999 | FAIL, CF-002: rules0/GREEN; receipt1791449601556 |
| Возвраты и остальные endpoints после первого product failure | NOT_RUN |
| Установка новой обещанной сборки, persistence/restart | NOT_RUN |

Пять техник и source input→parser→evaluator→state→table/chart в
[research](task-28904-r7-research.md). Дополнительный positive control исключает
ошибку построения dxf/package. Raw duplicate exact rules и alpha232 по теме
не объявлены багами; первоначальный opaque/count1 expected исправлен.
Controlled OS picker не аттестует настоящий Windows dialog. FixtureSHA не меняется,
глобальная настройка fromTable восстановлена через UI в finally.
Source fix8окт не объявлен установленным исправлением.
Баги оформляются к основной28554: [CF-002](BUG-R7-CF-002-negative-rules-missing.md),
[CF-003](BUG-R7-CF-003-background-does-not-reset.md).
