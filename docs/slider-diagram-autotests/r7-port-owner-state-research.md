# CDP owner при TCP State0 — исследование 08.10.2026

## Alternate fetch — NOT_IMPLEMENTED

После actual ECONNRESET/deadline возможен только диагностический запрос
fixed127.0.0.1/sameport/json/version с1500ms, redirect:error и64KiB limit.
Далее authoritative PID/path проверяются повторно. Даже alternate200 не
меняет primaryfalse и не разрешает attach. Реализация отложена: последние
startup завершались успешно, до нового actual failure runtime не расширяется.

## Подтверждённая unowned connection после restart

Growth28762 первый bar3 остановился до restart на invalid endpoint:
CIM State2/PID0/local8080/remote50894, оба адреса loopback. Наш read-only
live query подтвердил public enum Listen/int2 и raw System.Byte2, поэтому
это не ошибка приведения enum. Одноразовый P/Invoke GetExtendedTcpTable
OWNER_PID_ALL вернул для того же endpoint State11(TIME_WAIT)/PID0/remote50894.
Netstat тоже дал противоречивый LISTENING0, поэтому считать CIM2 доказанным
listener без endpoint/PID условий нельзя.

Добавлено только evidence-bound исключение: PID0, точный local port,
оба loopback и peer port1..65535 — unowned connection, не attachable owner.
Оно не переименовывает исходный State2. PID0 с remote0, positive PID с
invalid endpoint, foreign address, ambiguity/unknown executable продолжают
failclosed. Mixed valid server+этот tombstone выбирает только valid unique
server PID. 26 targeted unit PASS; native retry выполняет основной.

## Invalid server endpoint: следующий bounded capture

Bar4 остановился до business на invalid server endpoint. После cleanup
read-only CIM8080 не содержал строк, поэтому TIME_WAIT/client contamination
не доказана. Server filtering не изменён. Guard error теперь включает максимум
8 строк: state/PID/localPort/remotePort и address kind loopback/wildcard/other;
raw IP, command, executable path и response body отсутствуют. Следующий
native запуск основного должен дать фактический endpoint proof до выбора
какого-либо filtering исправления. Unit проверяет truncation/privacy.

## Native95036: положительный startup, business ещё не проверен

С diagnostic version startup width3 в95036 завершился, но сценарий
остановился на native Range cell geometry. HTTP false в этом запуске не
воспроизведён; telemetry сохраняется, общая проблема timing не объявляется
исправленной. Полный width business результат NOT_RUN. Это дополняет
controlled fetch/node:http fast200 proof, не заменяет будущую диагностику
при повторном CDP_NOT_READY. Windows discovery source заморожен.

## Ограниченная диагностика HTTP probe

25895 следующий width запуск снова остановился до business на startup
CDP_NOT_READY. Основной controlled собственный blankPID16024 подтвердил:
fetch, node:http agent:false и default agent возвращают200/Chrome109,
445bytes/end<10ms; WindowsTargetDiscovery owner на том же процессе успешен.
Гипотеза постоянной несовместимости Connection:close НЕ подтверждена.

Для следующего реального Playwright failure добавлен CdpProbeOutcome:
reason deadline/requestError/responseError/json/status/browser/size, elapsedMs,
bytes/status и response completion flags; Browser≤80 и whitelist четырех
безопасных response headers≤120. Полный body и error message не сохраняются.
Это только диагностика; authoritative PID/executable guards, HTTP deadline,
late same-owner restriction и process isolation не расширены. Injected
boolean probes в unit поддерживаются. Real mock invalid JSON и partial
deadline подтверждают ограниченность полей/отсутствие body. 24 unit PASS.

## Поздний owner probe после CDP connect

40946 width запуск остановился до business при повторном HTTP probe:
kernel PID/path уже подтверждены, CDP target подключён и document ready,
но новый version request временно CDP_NOT_READY. Добавлен узкий reuse:
только typed notready с тем же PID и точной executable string, которые
проверены в данном launch, допускает уже подтверждённого owner. Никакого
глобального кэша. Изменившийся PID/path, undefined/ambiguous/metadata ошибки
не допускают session. Cleanup не завершается по чужому changed PID; закрывает
только ранее подтверждённый свой owner/launcher, не маскирует исходную ошибку.
23 targeted unit PASS, включая same owner, typed changed PID/path и обычный
resolved mismatch. Native validation нового late guard выполняет основной.

Framework baseline bb53270. Запуск family19 остановился до business GUI:
Get-NetTCPConnection с State Listen не обнаруживал порт8080, хотя прямой
localhost CDP Chrome109 отвечал200. Основной подтвердил PID8000/editor path,
собственный testwindow title и отсутствие Р‑7 до launcher. CIM без State
дал unique local127.0.0.1:8080, remote0.0.0.0:0, PID8000, rawState0.
Наш независимый read-only native IPHelper GetExtendedTcpTable(AF_INET2,
TCP_TABLE_OWNER_PID_ALL5) подтвердил тот же port/PID/State0. Netstat не
обнаружил listener. State0 не трактуется как доказанный LISTENING2;
причина поведения Windows UNKNOWN. Sandbox native probe дал ACCESS_DENIED5,
узкий escalated read-only probe дал authoritative результат. Процесс
завершил основной после проверки собственного title/path, не этот субагент.

Согласован bounded repair: PID берётся только из kernel/CIM exact local
endpoint/remote wildcard0, positive unique PID и executable lookup.
Для State0 endpoint обязан быть loopback; direct node:http CDP200 Chrome
дополняет server proof, но никогда не определяет PID. Foreign executable
остаётся busy и отклоняется существующим caller guard. Ambiguous/malformed/
unknown executable явно PORT_OWNER_UNKNOWN, не свободный порт. Netstat
fallback сохранён только при CIM failure и exact TCP LISTENING/unique PID.

Только confirmed Р‑7 owner+CDP notready имеет typed CDP_NOT_READY.
Startup повторяет только эту причину до deadline; prelaunch busy остаётся
failclosed. Timeout не attach; cleanup закрывает только подтверждённые
owned PID/launcher. Ошибка cleanup owner lookup не маскирует исходную ошибку
и не пропускает launcher. Registry/services/config/product feeds не менялись.

SocratiCode health PASS; framework green2066chunks,337files836edges.
Context artifacts отсутствуют: NOT_APPLICABLE. Linked search нашёл owner
273–317; graph/symbols подтвердили зависимости r7-application и unit/native
specs. Qualified flow owner NO_SYMBOL; exact read подтвердил launch→
waitForR7DebugOwner→owner→executableForPid, а также startup cleanup. Корпус
требований продукта к этим infrastructure тестам NOT_APPLICABLE; независимый
oracle — authoritative port/PID proof и сохранение process isolation.

Изменены framework src/r7/windows/r7-application.ts и его unit spec.
20 targeted unit PASS, global typecheck и target ESLint PASS (22486 exit0).
Покрыты local/foreign ports, duplicate IPv4/IPv6 PID, ambiguity/malformed,
State0 valid/unknown path/nonloopback/no-CDP, established, foreign process,
real mock HTTP/no-PID, startup notready→ready/timeout и cleanup failures.
Native validation основного66034: manifest
`release-28554-copy-style-hidden-sdk-font-smoke-20261008.json`,
expected1/unexpected/skipped/flaky0,82195ms. Start/create/copy/save/restart
hiddenbar1 завершились fullPASS без owner ошибок. Это ограниченная runtime
валидация нового discovery; не общий PASS release/family19/Mekko.

Framework runbook: docs/r7-port-owner-state-research.md; там runtime условия
и команды unit/typecheck/lint. Карты и checkpoint обновляет основной.
