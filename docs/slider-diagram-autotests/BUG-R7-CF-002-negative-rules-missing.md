# CF-002: отрицательные условия не импортируются

08.10.2026. Основная28554, функционал28904. Р‑7 2025.4.1.1604/plugin11.0.1;
core dc11d699/desktop b3ad513d, payload→commit UNKNOWN.

Собственный валидированный XLSX: одна cellIs rule, priority1, sqrefB2,
один dxf redFF0000, direct fill green00B050. Контроль lessThan использует
тот же XML/package/dxf/range/native import и показывает RED table/chart.
Для notEqual5 вход4.999 должен краситься; для notBetween4/6 вход3.999 должен
краситься. Actual: raw rules0, table GREEN, chart GREEN. Значения и диапазон
верны; отсутствие условия не ошибка данных. Native business import/range/apply,
OS picker controlledfixture, fixture creation/data seam явно раскрыты.

Source текущего parser уже содержит negative operators, evaluator использует
matchesNegativeCellCondition. Заявленный source fix не доказывает исправления
установленного payload; точная binary/root attribution UNKNOWN.
[Research и flow](task-28904-r7-research.md).
Последующие boundary/false→true/reset для отсутствующих правил NOT_RUN.
Два exact identical внутренних rule objects положительного контроля являются
наблюдаемой storage representation; число rawobjects не product contract.
