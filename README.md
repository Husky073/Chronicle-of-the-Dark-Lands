# Chronicle of the Dark Lands

Фэнтези-RPG про вылазки из деревни на краю Чернолесья. Выбирайте цель и маршрут, следите за запасом света на обратный путь, сражайтесь пошагово и используйте доставленную добычу, чтобы подготовиться к следующей вылазке.

[Архитектура репозитория](ARCHITECTURE.md) описывает назначение папок, границы модулей и проверки при изменении игры.

[Engineering Code Style Guide v1.0](ENGINEERING.md) описывает правила разработки, выбор тестов и критерии готовности задачи. Для передачи работы используйте [шаблон задачи](docs/templates/task.md).

## Запуск

На ПК с Windows установите Node.js 18+ и Git. Для запуска используйте отдельные лаунчеры.

| Лаунчер | Адрес | Источник |
| --- | --- | --- |
| `Launch-DEV.cmd` | `http://127.0.0.1:5173/` | Файлы текущей рабочей папки, включая незакоммиченные правки |
| `Launch-PROD.cmd` | `http://127.0.0.1:4173/` | Последний доступный коммит `prod` на `origin` |

Лаунчер открывает игру в браузере. Оставьте его окно открытым, пока используете игру. Нажмите F5, чтобы загрузить актуальные файлы DEV или проверить обновление PROD на GitHub. При сбое GitHub PROD показывает последнюю загруженную копию и помечает её в углу. Для первого запуска PROD нужен доступ к `origin/prod`. После изменения `serve-game.cjs` перезапустите лаунчер, чтобы загрузить новый код сервера.

Метка внизу слева показывает режим, версию и короткий хеш коммита. Версия `v0.27.0` соответствует PR #27. Номер берётся из последнего объединённого PR в истории первого родителя, а хеш различает коммиты между релизами. В DEV также видны локальные правки.

Сохранения DEV и PROD раздельные. Старые сохранения с `file://` доступны при открытии прежнего `index.html` напрямую.

### Архив для друзей

[Скачать последнюю версию для Windows x64](https://github.com/Husky073/Chronicle-of-the-Dark-Lands-Downloads/releases/latest/download/Chronicle-Windows-x64.zip).

Из основной рабочей папки на Windows x64 запустите `node build-portable.cjs`. Скрипт соберёт ZIP из `origin/prod` и положит его рядом с папкой репозитория. Чтобы обновить локальную ссылку на релиз перед сборкой, выполните `git fetch origin prod`.

После слияния в `prod` GitHub Actions собирает ZIP из коммита релиза и публикует его по ссылке выше. Для ручной публикации с авторизованным GitHub CLI используйте `node build-portable.cjs --publish`.

Для запуска достаточно распаковать ZIP целиком и открыть `Chronicle.exe`. В архиве уже есть Node.js. Игра открывается в браузере на `http://127.0.0.1:4273/` и работает офлайн. Сохранения привязаны к этому адресу и профилю браузера.

### Ветки и выпуск

- `dev` — ветка для интеграции и проверки. Создавайте рабочие ветки от актуальной `dev` и открывайте PR в `dev`.
- После слияния правок обновите локальную `dev` через `git switch dev` и `git pull --ff-only`. Запускайте DEV из этой рабочей папки.
- После проверки откройте PR из `dev` в `prod`. Сливайте через Create a merge commit, чтобы сохранить историю dev. После слияния релиз доступен в PROD по F5, а версия берётся из номера PR.

## Проверка JavaScript

В корне проекта с Node.js 24 установите зависимости командой `npm ci`. После этого запускайте `npm run lint` для проверки JavaScript, скриптов Node.js, тестов и конфигурации ESLint. Команда выводит файл, строку и правило. Файлы остаются без изменений.

[Конфигурация ESLint](eslint.config.mjs) различает скрипты браузера, общие игровые модули и CommonJS. Если правило боя напрямую обращается к `document`, проверьте границу между расчётами и интерфейсом. Проверка работает локально и в GitHub Actions. Для запуска самой игры ESLint не требуется.

### Форматирование JavaScript

После `npm ci` можно проверить выбранный файл без записи на диск. Передайте путь после `--`.

```sh
npm run format:check -- src/combat/rules.js
```

Prettier проверяет весь указанный файл. Для нового файла перед сдачей проверьте его целиком. В старом коде форматируйте только изменённый фрагмент через выделение в редакторе и просмотрите `git diff`. Сообщение о старых строках не требует переписывать их в текущей задаче. Не запускайте массовое форматирование проекта и отключите форматирование всего файла при сохранении, если редактор выполняет его автоматически.

На этом этапе проверяем `.js`, `.cjs` и `.mjs`. [Правила Prettier](.prettierrc.json) дополняют [EditorConfig](.editorconfig). [Исключения](.prettierignore) сохраняют разметку, стили, документацию, JSON и отчёты тестов без изменений. Для запуска игры Prettier не требуется.

### Проверка кода в PR

Для каждого PR в `dev` задание `Code quality` запускает ESLint по проекту и Prettier по изменённым файлам JavaScript. Повторить проверку локально можно после `npm ci` в рабочей ветке.

```sh
git fetch origin dev
npm run lint
npm run format:pr
```

Локально скрипт проверяет коммиты текущей ветки с момента её расхождения с `origin/dev`. Незакоммиченные правки проверяйте через `npm run format:check -- путь`. В GitHub Actions проверяется результат пробного слияния с базовой ревизией PR.

- Новый файл или файл, который уже проходил Prettier, должен пройти проверку целиком.
- Если обе версии файла расходятся с правилами, в журнале появится предупреждение. Проверьте изменённые строки вручную. Скрипт не определяет, выросло ли число расхождений внутри такого файла.
- После полного исправления и слияния файла следующая проверка будет строгой. Для обеих версий используются настройки из проверяемой ветки.

Проверка не меняет файлы. Если Git не нашёл базовую ревизию или Prettier не смог разобрать код, задание завершится ошибкой.

## Автотесты

Для запуска тестов из корня репозитория используйте Node.js 24.

```sh
npm ci
node --test
npx playwright install --no-shell chromium
npx playwright test --project=chromium
```

На Linux для установки браузера и его системных библиотек используйте `npx playwright install --with-deps chromium`. Playwright запускает штатный DEV на `127.0.0.1:5173` и проверяет рабочую папку через `/__chronicle`. Тесты используют отдельные профили. Для запуска игры через лаунчер или `index.html` установка тестовых зависимостей не нужна.

Для отдельной проверки TECH-5.1.1.2 запустите `node scripts/check-starting-attributes.cjs`. Скрипт перебирает 1 953 125 вариантов стартовых ступеней, сверяет число наборов после каждого условия и проверяет обратное преобразование допустимых значений.

В PR в `dev` идут три независимые проверки — `Code quality`, `Node.js tests` и `Chromium tests`. Отчёт Playwright, снимки и трассировки упавших проверок доступны в артефакте `chromium-failure`.

### Снимки интерфейса Седого карьера

Проверки оформления, геометрии и команд из `e2e/quarry-ui.spec.cjs` выполняются на Linux и Windows. Сравнение PNG включается через `CHRONICLE_QUARRY_VISUALS=1` после визуальной приёмки. На GitHub это переменная репозитория с тем же именем. При включённом сравнении CI завершает проверку ошибкой, если эталон отсутствует или изображение отличается.

Эталоны для CI снимайте на Ubuntu 24.04 с Node.js 24, Chromium из lock-файла Playwright и пакетом `fonts-liberation`. Тест использует локаль `ru-RU`, DPR 1, окна 1440 × 900 и 390 × 844 и отключает анимации при снимке. Для сравнения в том же окружении на компьютере с Windows подойдёт Ubuntu 24.04 в WSL или Linux-контейнер. Снимки Windows имеют отдельный суффикс и сравниваются с отдельно принятыми эталонами Windows.

После согласования изменения дизайна обновите только затронутые PNG. Например, для панели героя на широком экране используйте Ubuntu из предыдущего абзаца.

```sh
npm ci
npx playwright install --with-deps chromium
CHRONICLE_QUARRY_VISUALS=1 npx playwright test e2e/quarry-ui.spec.cjs --project=chromium -g 'UI-01 character 1440x900$' --update-snapshots=changed
CHRONICLE_QUARRY_VISUALS=1 npx playwright test e2e/quarry-ui.spec.cjs --project=chromium --repeat-each=3 --update-snapshots=none
```

Для первого набора после приёмки запустите тот же файл с `CHRONICLE_QUARRY_VISUALS=1` и `--update-snapshots=missing` в окружении CI. Перед коммитом просмотрите кадры и добавьте только согласованные PNG. Сравнение допускает до восьми отличающихся пикселей на мобильных скошенных краях.

## Как пройти

1. Выберите соседнюю точку на карте или в списке «Идти дальше» и подтвердите переход. После прибытия остаётся выбранной текущая точка. Нажмите «Исследовать локацию», чтобы открыть местные действия, или продолжайте путь. В прологе можно разобрать завал или пройти в деревню через старый пост.
2. Прибытие в деревню завершает пролог и открывает вкладки «Деревня» и «Мир». В таверне нажмите «Отдохнуть». На карте мира откройте Чернолесье, затем выберите Сумеречный лес или Седой карьер на карте локации.
3. Исследуйте точку, чтобы собрать детали, поднять ящик или начать бой. Цифры на переходах показывают расход света. Панель точки показывает, сколько света потребуется для возвращения к выходу.
   В бою обычный удар расходует 1 силу, а вспышка — 2 силы и срывает подготовленную атаку. «Перевести дух» восстанавливает до 2 сил и отдаёт ход противнику. Враг либо готовит удар на 4 урона, либо защищается и получает на 2 урона меньше.
4. Вернитесь к выходу региона и нажмите «Вернуться в деревню». Алхимик установит линзу за две детали. Фонарь получит семь ячеек, а журнал покажет задание на трос.
5. Пополните фонарь в таверне после установки линзы и отправляйтесь в Седой карьер. Пройдите через Каменный мост и Отвал в Нижнюю штольню. Три перехода туда, сбор троса и три перехода обратно требуют ровно 7 единиц света. Обычную добычу можно искать в отдельной вылазке. Трос появляется в штольне после установки линзы и до его доставки в деревню.
6. Донесите трос до деревни и соберите крюк у ремесленника. После сборки выберите один предмет на вылазку в кладовой у ремесленника или в слоте «Инструмент» на вкладке «Герой».
   - **Крюк** даёт доступ к спуску из штольни к выходу за 1 свет. На карте он отмечен стрелкой.
   - **Маслёнка** пополняет фонарь на 2 света до его максимальной ёмкости. Кнопка «Долить масло» доступна в панели «Действия» во время вылазки. Маслёнка пополняется к следующей вылазке.

## Бой в Седом карьере

Золотое кольцо отмечает героя, красные клетки показывают следующий удар стража, а золотые следы — доступный шаг вне зоны удара. Выбор соседнего свободного гекса завершает ход. Площадки карьера соединены пандусом. Обломок стены и обрыв блокируют проход и перекрывают линию атаки.

«Удар» достаёт до соседней клетки. «Вспышка» действует на расстоянии до трёх гексов по прямой и прерывает атаку стража. «Перевести дух» восстанавливает силы. После защищённого хода страж может приблизиться к герою. Позиции бойцов сохраняются после каждого хода.

Очередь ходов расположена сверху. «Пропустить ход» передаёт ход стражу без расхода сил. В нижней части экрана показаны здоровье и силы героя, подсказки по местности и три боевых действия.

Чтобы проверить бой сразу, в режиме разработчика загрузите контрольную точку «Седой карьер перед боем» и нажмите «Начать бой».

## Деревня и запас света

На карте Чернолесья можно сразу открыть Город у слияния рек, Лагерь разбойников, Сторожевую башню и Хижину в лесу. Нажмите на здание, чтобы открыть его панель. Кнопка «Чернолесье» возвращает на карту региона.

- **Таверна** показывает этап «Дороги снабжения». Кнопка «Отдохнуть» пополняет здоровье, свет и силы. При нехватке света или сил рядом с вывеской появляются значки.
- **Ремесленник** собирает крюк. Через его панель открывается кладовая с добычей и выбором снаряжения.
- **Кузнец** восстанавливает мост в Сумеречном лесу.
- **Алхимик** устанавливает линзу фонаря.

Для регионов без поселений доступна исходная сцена лагеря с костром, мастерской и кладовой.

В начале каждой вылазки места обычных находок и противников выбираются случайно. Событие раскрывается после исследования точки. Если вы миновали хотя бы две разные точки без исследования и ничего не обнаружили, при первом подходящем возвращении на знакомую точку есть шанс встретить дорожных стражников. Можно спрятаться, вступить в бой или обойти стражу за 1 свет. Если вас заметили, можно откупиться за 2 металла из добычи или запаса. Расположение событий и исходы встречи сохраняются до конца вылазки.

В некоторых вылазках вместо обычного сбора металла попадается тайник. После осмотра точки подтвердите окно «Событие». Содержимое определяется при начале вылазки и сохраняется после F5. Обыск стоит 1 свет и требует запас хотя бы в 2 единицы. С вероятностью 60% вы получаете 3 металла, с вероятностью 25% ловушка отнимает 2 здоровья, а в остальных 15% случаев тайник пуст. При нулевом здоровье вылазка проваливается. Пропуск завершает событие до конца вылазки.

При возвращении остаются текущие здоровье, свет и силы. Если здоровье или свет на нуле, отдохните в таверне. При выходе с неполным фонарём игра показывает остаток света и предлагает **«В деревню»** или **«Выйти на локацию»**. Если фонарь гаснет вдали от выхода, добыча вылазки теряется. К выходу можно прибыть с нулевым запасом света.

## Дорога снабжения

У кузнеца можно **восстановить мост в Сумеречном лесу** за 4 металла. После ремонта переход между Опушкой и Просекой стоит 1 свет в любую сторону. Мост остаётся открытым во всех следующих вылазках этого прохождения.

За Просекой находится **Дальний склад**. После восстановления моста и до завершения «Дороги снабжения» там можно найти ящик с 4 металлами. Подъём стоит 1 свет. Пока ящик на руках, каждый переход расходует на 1 свет больше. Цена обратного пути с грузом показывается до подъёма. Ящик можно оставить в текущей точке без расхода света и позже снова поднять за 1 свет. Металл из ящика засчитывается при возвращении в деревню.

Первая доставка завершает «Дорогу снабжения». После неё квестовый ящик больше не появляется. После первой доставки ящика на карте маршрута Сумеречного леса у моста появляется метка **«Патруль»**. Патруль атакует при переходе от Просеки к Опушке с металлом на руках и начинает с защиты. Свет за переход расходуется после победы. Чтобы избежать боя, можно вернуться через Перекрёсток.

## Интерфейс

В шапке находятся вкладки «Мир», «Локация», «Деревня» и «Герой». Тропа с кнопкой «Чернолесье» ведёт из деревни на карту региона. На карте региона значок дома возвращает в деревню, а роза ветров открывает карту мира. Во время вылазки «Локация» возвращает к текущему маршруту, а «Деревня» доступна у выхода. «Герой» показывает портрет, слоты снаряжения и текущие характеристики.

Журнал показывает цель, текущие и пройденные задания. Выберите текущее задание, чтобы отметить золотистыми флажками нужные точки на карте и доступное действие в деревне. Повторное нажатие снимает отметки, а выбор другого задания переключает их.

Последний результат виден рядом с кнопками в правой панели «Действия», в том числе после возврата в деревню. Изменения маршрута видны на самой карте. Восстановленный мост становится доступным, а патруль отмечается у перехода.

Панель ресурсов справа в шапке показывает свет, здоровье, запас сил и металл. Золото, приглушённый красный и оливковый обозначают соответствующие шкалы. У металла отображается запас на складе, а добыча на руках указана отдельным числом.

## Сохранения и режимы

Прогресс автоматически сохраняется в браузере для этой страницы. Перезагрузка восстанавливает текущую точку, инвентарь и состояние боя. Откройте меню кнопкой ↺ в правом верхнем углу. Там можно выбрать режим или начать текущее прохождение заново.

- **Игрок** продолжает с последнего сохранённого действия. Игра автоматически использует контрольную точку при повреждении текущей записи.
- **Разработчик** использует отдельное сохранение. При первом переключении оно копируется из прохождения игрока. В меню можно загрузить последнюю контрольную точку, менять металл на складе и на руках, здоровье, свет и запас сил, а также загрузить готовую точку после пролога, после линзы, после сборки крюка и ремонта моста, на Дальнем складе, перед патрулём или перед боем в Седом карьере.

Контрольная точка обновляется при входе в регион, после решения о тайнике, перед боем, после его завершения или отхода и при возвращении в поселение. После F5 в бою сохраняются здоровье, силы, позиции и ход. После успешного отхода противник восстанавливает здоровье к следующей встрече. Полученный металл остаётся на руках до доставки в поселение.

Старые слоты переходят на формат 1 при первой успешной записи. При повреждении игра предупреждает, с какого состояния продолжен путь. Если версия сохранения новее версии игры, обновите игру. При ошибке записи нажмите «Повторить сохранение», чтобы записать готовый результат. После F5 доступна последняя успешная запись. При конфликте вкладок загрузка актуального прохождения требует подтверждения.

Чтобы сравнить два состояния линзы, загрузите в режиме разработчика «Деревня после пролога» и «Линза установлена». В каждом состоянии нажмите «Алхимик» на сцене.

## Временные иллюстрации

Иллюстрации созданы встроенным ImageGen. `continental-map.png` — фон карты мира, `world-atlas.png` — карта Чернолесья, `village-panorama.png` — панорама стартовой деревни. `camp-workshop.png` и `lantern-lens.png` основаны на референсе лагеря, а `hero-traveler.png` — на референсе героя.

<details>
<summary>Вымпел текущего задания — assets/interface/quest-pennant.png</summary>

```text
Use case: illustration-story. Production UI asset for the journal of Chronicle of the Dark Lands, an original medieval dark fantasy game. Generate a single isolated small hanging quest pennant matching a game interface of charcoal oak, restrained antique brass, and warm ivory type. Straight-on orthographic front view. One narrow vertical dark oxblood woven fabric ribbon with a shallow swallowtail cut, antique brass piping following the silhouette, one narrow burnished bronze suspension rod across its top, and a single clearly readable ivory embroidered four-point wayfinding star with short subsidiary points in the upper middle. Handcrafted aging, copper and muted warm tan highlights, grounded, realistic fabric and metal texture, strong clean silhouette legible when the whole icon is only 32 px wide. Center the subject, occupying at least 90% of image height, slight soft shadow tightly under the cloth. Tall composition. True transparent background. No lettering, no numbers, no UI frame or other objects.
```

</details>

<details>
<summary>Карта мира из референса</summary>

Use case: precise-object-edit. Input image 1 is the edit target. Reconstruct the world-map artwork from the provided original dark fantasy game reference as a clean landscape frame with approximately 3:2 aspect ratio. Remove the entire top navigation bar, seven floating label plaques, all letters, icons and outlines, and the entire large preview card in the bottom-right corner. Inpaint the scenery under each label and the card, continuing the fields, trails, trees, rocks, rivers and mist naturally. Crop only the header area, then reframe the resulting scene to 3:2 while keeping all major landmarks visible and in their same relative positions. Preserve the original composition: mirror-blue lake with ruins on the left, old stone fortress on forested upper-left hill, river settlement in lower left, central dense dark conifer forest with ancient gate ruins and hanging red banner, snowy mountain chain and old mountain fort in upper right, foggy distant lands along the far right, golden fields and windmill in lower middle. Maintain cohesive painterly cartographic terrain, muted forest greens and natural blue-gray and ochre lighting. This is only the art substrate for a working browser interface. No UI, no text, no map markers, no borders, no watermark or inset images.

</details>

<details>
<summary>Карта Чернолесья и герой</summary>

**Карта.** Use case: stylized-concept. Landscape 4:3 edge-to-edge world-map artwork for an original dark-fantasy game. Image 1 is a style and wide aerial perspective reference. Paint continuous explorable terrain with detailed, physically plausible painterly relief and the reference’s dusky green, gray-blue and ochre palette. On the left, a dense evergreen forest with a recognizable old ruined watchtower and a path to a clearing, centered around 30 percent across and 42 percent down. On the right, a visible medieval slate quarry carved in stepped stone benches with a small wooden hoist and access road, centered around 72 percent across and 51 percent down, backed by rugged mountains. A silvery river and old bridge link the forest foothills to the golden foreground, with a very small travelers’ camp at roughly 45 percent across and 77 percent down. Readable terrain features separated spatially, atmospheric natural light, mist on distant peaks, the map should feel inhabited but show no figures. All canvas is scenery, with no interface, text, logos, markers, border, inset, typography or watermark.

**Герой.** Use case: stylized-concept. A full-body item-menu character portrait from an original dark-fantasy game. Image 1 is the costume and medium reference, focus on the lone traveler in the right panel. Isolated standing adult traveler, facing almost forward in a reserved grounded posture, in a worn olive hood and mantle, muted dark red scarf, leather jerkin over modest weathered steel chest armor, travel boots. A simple sheathed sword at the hip. Detailed realistic painted rendering, restrained warm rim light, aged leather and fabric, readable silhouette. Full body visible from hood to boots, centered in a narrow portrait crop with a little breathing room around the outer silhouette, transparent surrounding alpha with no scenery, panel, floor, text, glow, icons, decorative frame or watermark.

</details>

<details>
<summary>Лагерь и линза из референса</summary>

**Фон лагеря.** Use case: precise-object-edit. Asset type: edge-to-edge illustration for an interactive dark fantasy camp. Input image 1 is the edit target. Extract the large left-hand camp scene and completely remove the upper game navigation and entire right interface panel by cropping them out. Remove the three floating text plaques and all gold building outlines from the illustration, reconstructing the wood, crates, and ground under them. Preserve the illustration’s specific scene and arrangement: fire and tripod at the lower left, crate shelter behind it, traveler with back to camera in lower center, clearly recognizable wooden workshop with lantern, anvil, and tool wall on the right, distant arch ruins, mountain and dusky sky. Preserve the camera angle, atmospheric painted realism, composition, and muted cool colors against warm fire and lantern. Frame it as one landscape image with the scene filling the canvas, about 4:3. Keep the workshop and left shelter in frame. Fresh in-game button labels will be overlaid in code. Output artwork only, with no lettering, border, outlines, icons, panels, compass, layout or watermark.

**Линза.** Use case: stylized-concept. Asset type: square item portrait for the lantern lens upgrade in the provided original dark fantasy game reference. Image 1 is the reference. Isolate the physical object depicted in the small item thumbnail at the top right: a single thick, convex lantern lens in an aged antique brass ring, leaning at a three-quarter angle on folded coarse cloth on a dark wooden bench. Subtle cold blue reflections on the glass and restrained warm highlights on the brass, painterly physical realism matching the reference. Compose the object large and centered with a little breathing room for a square crop. This is a separate piece of object artwork. Only the lens, cloth and shadowed bench are visible, with no game window, letters, border, card, symbols, or other items.

**Лагерь без персонажа.** Use case: precise-object-edit. Input image 1 is the edit target. Remove the one standing, hooded human figure in the center foreground, including their clothing, weapons, shadow and any artifacts of their silhouette. Inpaint the occluded central area with the existing gravel path, grasses and rocks leading into the small center tent. Continue the left tripod behind the figure where appropriate. The camp is completely empty of people, characters and silhouettes. Preserve the exact 4:3 framing, perspective, relative positions and recognizable details of the surrounding camp as closely as possible. The campfire at lower left, crates and shelter on the left and workshop with the lit lantern, anvil and tool wall on the right must stay at their original positions because game buttons are anchored over them. Keep the lighting, sky, ruined arch, mountains, trees, tent and painterly rendering consistent with image 1. No game UI, text, icons, border or watermark. Change only the figure and the pixels necessary to reconstruct the area behind it.

</details>

<details>
<summary>camp.jpg</summary>

Use case: stylized-concept. Asset type: wide 3:2 landscape background for a desktop dark fantasy game. Cinematic matte painting of a small medieval travelers' camp in a misty mountain pass before dawn. Viewer at ground level, tents and warm bonfire clustered in lower center, rugged sheer dark peaks layered into fog, distant pine silhouettes. Cool desaturated slate, off-black and olive against a restrained amber fire. Quiet and believable, fine painterly detail and deep atmospheric perspective. The playable UI is separate. No text, UI, borders, lettering, symbols, watermark or contemporary objects.

</details>

<details>
<summary>frontier.jpg</summary>

Use case: stylized-concept. Asset type: wide 3:2 background under interactive map markers for a dark fantasy game. Orthographic bird's-eye view of a gloomy medieval frontier: heavy evergreen forest and small stone ruins in the upper center, winding pale paths from the south, shadowed hills on the left, silvery river stretching from top right toward lower right, thin mist. Hand-painted terrain and topographical detail, muted smoky charcoal greens and cool gray, delicate warm gray highlights. Keep terrain clearly readable with a subdued value range and good detail across the canvas. No text, labels, legend, pins, frames, fantasy map icons, or watermark.

</details>

<details>
<summary>world.jpg</summary>

Use case: stylized-concept. Asset type: wide 3:2 background for an interactive dark fantasy world map. Top-down cartographic artwork on weathered deep-gray parchment, entire medieval frontier of mountain chains, pine woods, silvery estuary on the right, small rivers, muddy foothills. Meticulous engraved hatching and softly painted relief. Muted bronze and olive hues in deep slate shadows with fine scattered highlights. Older expedition atlas with an even subdued tonal range to support UI overlays. No text, writing, labels, compass, pins, grids, markers, borders or watermark.

</details>
