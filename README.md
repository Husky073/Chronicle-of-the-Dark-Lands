# Chronicle of the Dark Lands

Браузерный прототип для ПК. Откройте `index.html` в современном браузере. Сервер, зависимости и подключение к интернету для игры не требуются.

## Как пройти

1. Выберите соседнюю точку на карте или в списке «Идти дальше» и подтвердите переход. После прибытия остаётся выбранной текущая точка. Нажмите «Исследовать локацию», чтобы открыть местные действия, или продолжайте путь. В прологе можно разобрать завал или пройти к лагерю через старый пост.
2. Откройте глобальную карту и войдите в Сумеречный лес или Седой карьер.
3. Исследуйте точку, чтобы собрать детали, поднять ящик или начать бой. Цифры на переходах показывают расход света. Панель точки показывает, сколько света потребуется для возвращения к выходу.
   В бою обычный удар расходует 1 силу, а вспышка — 2 силы и срывает подготовленную атаку. «Перевести дух» восстанавливает до 2 сил и отдаёт ход противнику. Враг либо готовит удар на 4 урона, либо защищается и получает на 2 урона меньше.
4. Вернитесь к выходу региона и нажмите «Вернуться в лагерь». В лагере установите линзу за две детали. Дополнительные ячейки появятся на индикаторе фонаря, его ёмкость вырастет с 5 до 7.

5. После установки линзы снова откройте глобальную карту и отправляйтесь в Седой карьер. Пройдите через Каменный мост и Отвал в Нижнюю штольню. Три перехода туда, сбор троса и три перехода обратно требуют ровно 7 единиц света. Металл на Отвале можно забрать в другой вылазке.
6. Донесите трос до лагеря и соберите крюк в мастерской. После сборки в лагере можно выбрать один предмет на вылазку.
   - **Крюк** даёт доступ к спуску из штольни к выходу за 1 свет. На карте он отмечен стрелкой.
   - **Маслёнка** пополняет фонарь на 2 света до его максимальной ёмкости. Кнопка «Долить масло» находится под шкалой фонаря. Маслёнка пополняется к следующей вылазке.

В лагере можно **восстановить мост в Сумеречном лесу** за 4 металла. После ремонта переход между Опушкой и Просекой стоит 1 свет в любую сторону. Мост остаётся открытым во всех следующих вылазках этого прохождения.

За Просекой находится **Дальний склад**. В каждой вылазке там можно поднять ящик с 4 металлами за 1 свет. Пока ящик на руках, каждый переход расходует на 1 свет больше. Цена обратного пути с грузом показывается до подъёма. Ящик можно оставить в текущей точке без расхода света и позже снова поднять за 1 свет. Металл из ящика засчитывается при возвращении в лагерь.

После первой доставки ящика на глобальной карте у Сумеречного леса появляется отметка **«Патруль на мосту»**. Патруль атакует только при переходе от Просеки к Опушке с ящиком и начинает с защиты. Свет за переход расходуется после победы. Чтобы избежать боя, можно вернуться через Перекрёсток или оставить ящик перед мостом.

При возвращении в лагерь сохраняются текущие здоровье, свет и силы. Нажмите «Костёр», чтобы восстановить все три ресурса. С ненулевым запасом света и здоровья можно отправиться в вылазку с частично заполненными шкалами. Если фонарь гаснет вдали от выхода, добыча вылазки теряется. К выходу можно прибыть с нулевым запасом света.

## Сохранения и режимы

Прогресс автоматически сохраняется в браузере для этой страницы. Перезагрузка восстанавливает текущую точку, инвентарь и состояние боя. Откройте меню кнопкой ↺ в правом верхнем углу. Там можно вернуться к последнему состоянию в лагере или начать текущее прохождение заново.

- **Игрок** продолжает обычное прохождение с автосохранением и контрольной точкой в лагере.
- **Разработчик** использует отдельное сохранение. При первом переключении оно копируется из прохождения игрока. В меню можно менять металл на складе и на руках, здоровье, свет и запас сил, а также загрузить готовую точку у лагеря, после линзы, после сборки крюка и ремонта моста, на Дальнем складе или перед патрулём.

## Временные иллюстрации

Фоны созданы встроенным ImageGen. Ниже сохранены промпты для замены иллюстраций в следующих итерациях.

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
