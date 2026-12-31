# Файл проверки конвертера — 09.10.2026

Готовый файл: `C:/home/qa/slider/charts-autotests/artifacts/converter-kit/slider-converter-53-r7-windows.pptx`.
53 слайда: все20 пользовательских типов, отдельные таблицы и дополнительные
настройки. Рядом `.checklist.md`, `.manifest.json`, `.validation.json`.
Это исходник Р-7 Windows; преобразование в MS Office/Mac выполняет пользователь.

## Покрытие и сценарий

- 1–20: весь USER_CHART_TYPE_CATALOG, включая обе каскадные, обе Мекко,
  обе комбинированные, четыре line/area типа, XY, circular, radar и Гант.
- 21–39: цвет/градиент/прозрачность/штриховка/контур/тень, скругления,
  оси/сетка/легенда/таблица данных, разрыв шкалы, метки и линейные сегменты,
  стрелки/аннотации, ноль/отрицательные/дробные/большие числа и длинные подписи.
- 40–47: арифметика/СУММ(), выравнивание/шрифт/размер таблицы,
  даты задач и вех, оформление вех Ганта.
- 48–53: down/left (up/right уже представлены), даты/время, числовые форматы,
  отрицательная/нулевая разница итогов. Слайд25: числовая100%=10/35/10/35.

Работать с копиями. Маршруты: Р-7 Windows → MS Office Windows/Mac → Р-7 Windows;
Р-7 Windows → Р-7 Mac → Р-7 Windows. После каждого перехода сохранять новый
PPTX, полностью закрывать приложение, повторно открывать, сравнивать вид,
открывать редактор Slider, проверять данные/настройки, менять одно значение
или дату и проверять сохранение/reopen. Картинка без редактируемой модели не PASS.

Oracle — исходные данные, выражения, настройки, геометрия и вид до перехода.
Storage, служебная версия и ID могут меняться при миграции; побайтное равенство
преобразованного OLE не требуется. Manifest содержит исходные модели/хэши.

| Техника | Случаи |
| --- | --- |
| Эквивалентность | Все семейства типов/данных, table отдельно, Windows/Mac |
| Домен | Тип × настройки × платформа × storage × save/reopen/edit |
| Границы | Ноль/минус/дробь/большое число, малый сегмент, custom100%=, равные итоги |
| Позитивная | Вид, редактирование и сохранность исходных данных после reopen |
| Негативная | Повторная конвертация без дубликатов; текст остаётся текстом; оригинал неизменен |

Некоторые исходные изображения имеют watermark FREE. BAR-024 уже есть в
формульных примерах: не считать исходную ошибку новым дефектом конвертера.
Формулы в100%= не поддерживаются; малый радиус зависит от размеров сегмента.
Embedded fonts не входят в обязательный критерий текущего Р-7 релиза согласно
ответу разработчика и последнему указанию пользователя о его приоритете.
Набор не покрывает все сочетания, XLSX-host, внешние привязки и malformed files.
Для них нужны отдельные проверки. Нужны также созданные с нуля MS Office
Windows/Mac файлы, чтобы круговая конвертация не скрывала различия форматов.

## Сборка и проверки

Использованы собственные сохранённые QA-примеры из artifacts; коммерческий
оригинал Mac не включён. OLE, модель, изображения и геометрия неизменны.
Изменены только OPC пути/relationships, добавлены обычные текстовые заголовки.
Общий import/export генератора презентаций не используется: opaque OLE
плагина необходимо сохранить. Это сборка fixture, а не конвертация продукта.

Сборщик [assemble-converter-kit.py](../../scripts/charts-autotests/assemble-converter-kit.py)
вызывает [inventory-converter-fixtures.py](../../scripts/charts-autotests/inventory-converter-fixtures.py).
[Тесты](../../scripts/tests/test_converter_kit.py) проверяют сохранность двух
источников, отсутствие duplicate content types, missing relationships и пути.
Из корня control-plane, output должен быть новым файлом:

```powershell
.venv/Scripts/python.exe -X utf8 scripts/charts-autotests/assemble-converter-kit.py --output C:/home/qa/slider/charts-autotests/artifacts/converter-kit/НОВЫЙ-ФАЙЛ.pptx
.venv/Scripts/python.exe -X utf8 -m unittest discover -s scripts/tests -p test_converter_kit.py
```

PASS: XML/relationships/hashes OLE/images; независимый package validator53slides,
217relationships,0findings; existing OOXML inspector53полныхмодели; реальное
открытие отдельной сессией Р-7 —53 SDK модели совпали с исходниками;
отрисованы53слайда; unit3/3. Выполнен обзор всех53 слайдов и отдельный просмотр
оформления столбцов; контактные листы не являются полной пиксельной экспертизой.
MS Office/Mac конвертация и редактирование всех объектов NOT_RUN.

Первый native запуск с относительным путём не получил CDP target; абсолютный
путь решил проблему. Package validator выявил duplicate content-type override;
исправлено и повторно проверено. Временные версии не передавать как эталон.

Research: SocratiCode healthOK; FW GREEN2101chunks/343files872edges/watchactive;
core GREEN3462chunks/1146files4215edges/watchactive. Linked search fixtures,
symbol/flow inspectSliderShapes → readOleShapes → parseOleModel;
graph1import/105consumers. Host bridge DYNAMIC_RUNTIME подтверждён SDK.
Core dc11d699, desktop b3ad513d, payload lineageUNKNOWN; source не менялся.
