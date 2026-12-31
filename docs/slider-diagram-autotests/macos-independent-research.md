# Независимое исследование Slider Diagram на macOS — 15.10.2026

## Правило применимости

По прямому указанию пользователя Mac имеет собственное исследование, test basis,
набор проверок и вердикт. Windows-кейсы — кандидаты для проверки применимости,
а не нормативные expected results. Windows PASS/FAIL не переносится на Mac.
Общие drivers допустимы только после проверки их seams на реальном Mac.

## Идентичность исследуемой системы

| Компонент | Подтверждённое состояние |
| --- | --- |
| ОС | macOS 27.2, build 26B5101f, arm64 |
| Р-7 приложение | 2026.1.2, arm64 |
| Последние Mac-вложения задачи 28554 | 5 октября: SliderDiagram_R7.pkg и SliderDiagram_signed.pkg |
| Р-7 пакет | identifier ru.slider-ai.diagram.r7-office, version 11.0.1 |
| MS пакет | identifier ru.slider-ai.diagram.ms-office, version 10.1.0 |
| SHA256 Р-7 pkg | 98090c53aa4719de703cd8ab9aa3de81d67c8aa0377b237a8b6c2c7f8fd40edf |
| SHA256 MS pkg | 6aa239983f670c153a218c6408d57a8ac7c76abcfbd4fbb0517c61e679992811 |
| Установленный plugin | Все 203 файла совпадают с slider.plugin Р-7 пакета |
| Общий server binary | Побайтно совпадает с MS-пакетом; отличается от Р-7 варианта |
| Архитектура сервера | x86_64; способ трансляции отдельно не аттестован |
| Установка/подпись пакетов | Installer не запускался; Р-7 no signature. MS: ранний sandbox receipt invalid signature; повтор вне sandbox подтвердил Apple developer distribution и notarization. Установочная приёмка не проводилась |
| Payload → product source SHA | UNKNOWN. Текущий core build/v12 не считается исходниками установленного Mac 11.0.1 |

Пакеты получены через авторизованный встроенный браузер из
[задачи 28554](https://tracker.example.internal/workgroups/group/16/tasks/task/view/28554/).
Вложения от 14 октября относятся к Windows/Linux. Windows 12.0.0-rc.1 не является
версией проверяемого Mac-плагина. В Mac payload нет sourcemaps; связь с source
нельзя восстановить только по номеру текущей ветки.

## Исследованные отличия среды и реализации

1. Raw argv при запуске Mac-приложения оставлял home target; LaunchServices
   открывает конкретную PPTX. Это characterization запуска, не product defect.
2. Регистрационный диалог существует вне CDP. Известная кнопка «Продолжить»
   нажимается через Accessibility для своего PID, по указанию пользователя.
3. Р-7 конвертирует PPTX через x2t; дочерний процесс временно наследует listener,
   затем может стать zombie между снимками lsof и ps. Это исследовано на Mac;
   Windows-правила поиска процессов сюда не копируются.
4. Общий сервер может происходить из другого Mac-пакета. Проверка только
   версии config.json не доказывает идентичность всех компонентов.
5. AX главного окна предоставляет меню, но не полную структуру editor canvas.
   Основной editor seam — CDP; ошибка координатного инструмента не является багом продукта.
6. Изображение после reopen содержит данные 10/24 и 15/18, суммы 34/33.
   Это наблюдение конкретного bar, а не аттестация Mac visual coverage.

## Flow и границы текущего эксперимента

`literal matrix → Luckysheet API → состояние таблицы/диаграммы → Save диаграммы
→ OLE → Save презентации → PPTX на диске → quit → новый PID → reopen → read-back`.

Изучен фактический `SliderDiagramDriver.setData`: он использует setRangeValue,
а не пользовательский ввод. Поэтому ввод/клавиатура/clipboard им не аттестуются.
Первый Save вызывался через host seam AscDesktopEditor_Save. Новый независимый эксперимент
проверил реальное меню Mac «Файл → Сохранить», его доступность и outcome.
Наличие shortcut в меню не доказывает выполнение Cmd+S.

Исходные значения заданы независимо от formatter: A=10/12, B=20/18;
изменённые A=10/15, B=24/18. Oracle сохранения — те же literal данные в независимом
OOXML read-back и в новом runtime после закрытия. Функция продукта не вычисляет
expected, а успешный ответ Save не заменяет проверку файла.

## Собственный реестр Mac-проверок

| ID | Вопрос, expected и независимый oracle | Primary layer | Вердикт Mac |
| --- | --- | --- | --- |
| MAC-PAYLOAD-001 | Файлы соответствуют известным Mac-вложениям; SHA256 из offline pkg отдельно для plugin и service | integration | MATCH: автоматический preflight 203/203 + MS shared service перед GUI; это identity, не release acceptance |
| MAC-LIFECYCLE-001 | После изменения literal matrix и Save новая сессия читает те же значения; независимый PPTX/OLE read-back | integration | PASS в указанном scope; финальная серия 3/3 повторов одного кейса |
| MAC-SAVE-002 | Нативное меню «Сохранить» доступно для своего документа и записывает изменения; disk + новый PID/reopen | integration | PASS: 26.4s и22.8s, два повтора одного сценария; меню enabled, AXPress и disk/reopen подтверждены |
| MAC-DATA-003 | Native ввод положительных/нулевых/отрицательных/пустых значений, undo/redo; literal input и invariant восстановления | UI | NOT_TESTED; применимость классов исследовать на Mac |
| MAC-XLSX-004 | Выбор файла/Cancel, path missing/restore, refresh; неизменный synthetic XLSX и disk/reopen | integration | NOT_TESTED; Mac file access и picker seam UNKNOWN |
| MAC-TEXT-005 | Сохранность явных переносов при изменении шрифта; literal text и Mac DOM/raster measurement | UI | NOT_TESTED; Windows TEXT-HEIGHT-001 не является вердиктом Mac |
| MAC-LICENSE-006 | Роли и переходы лицензирования; утверждённый Mac contract и независимый UI result | integration | ORACLE_REQUIRED; Windows key/session workflow не переносится автоматически |
| MAC-MSOFFICE-007 | PowerPoint host, редактирование, Save/reopen и связи | integration | NOT_TESTED; Р-7 PASS не покрывает MS Office |

## Модель рисков и достаточность

Применены семь карточек qa-test-design: K-KANER-ORACLE-INDEPENDENT,
K-TANG-STATE-INTEGRATION, K-MOHAN-DATA-END-TO-END,
K-TANG-INTERACTION-REACHABILITY, K-TANG-VISUAL-STABLE-PROPERTIES,
K-COPELAND-BOUNDARY-TRIPLE, K-GOOGLE-EXPLORATORY-CHARTER.
Связанные risk_tags/techniques/coverage criteria проверены в taxonomy;
conflicts.json пуст. Reference-product extension не задаёт Mac contract.

| Техника | Mac область и текущая граница |
| --- | --- |
| Equivalence | Уже: свой/чужой/неизвестный процесс, известный/изменённый/отсутствующий payload. Данные: пока только обычные положительные числа |
| Domain | Уже: executable, parent PID, listener и artifact root. Впереди: тип диаграммы × host × input mode × locale/файл |
| Boundary | Уже: bounded CDP response/timeout; функциональные ноль/знак/overflow/текстовые границы ещё не покрыты |
| Positive | Create/edit/Save/disk/restart/reopen одного bar; native меню Save исследуется отдельно |
| Negative | Unit: чужой owner, invalid payload, traversal, missing/tampered assets, cleanup failures. Product Cancel/ошибочные данные ещё не проверены |

Критерий достаточности каждого следующего Mac-кейса: идентифицированный payload,
доказанный публичный/интеграционный seam, отдельный expected и supporting evidence,
значимые классы/границы/переходы, save/read-back/reopen где применимо. Один pilot,
число unit-тестов или совпадение с Windows не означает полного покрытия Mac.

[Операционный статус и команды](macos-automation.md).

## Новое runtime characterization и собственный итог

На реальном Mac OS27.2/arm64 renderer сообщает platform MacIntel, locale en-US,
DPR2, viewport1710×945. User-Agent содержит Intel Mac OS X10_15_7,
Chrome109/AscDesktopEditor7.4.0. Это строки renderer, не доказательство фактической
версии engine/ОС/CPU. Русское меню и en-US renderer требуют отдельных опытов
для чисел/дат и keyboard/focus. Это наблюдение, не подтверждённый баг.

Один исполняемый Mac integration подтверждает свойства MAC-LIFECYCLE-001 и
MAC-SAVE-002, а preflight даёт MAC-PAYLOAD-001. Количество требований не выдаётся
за количество независимых тестов. Собственный [вердикт Mac](macos-verdict-2026-10-15.md)
не меняет Windows-реестр и не является приёмкой всего Mac-релиза.
