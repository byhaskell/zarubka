<p align="center">
  <img src="site/icon.png" width="96" height="96" alt="" />
</p>

<h1 align="center">Zarubka</h1>

<p align="center">
  Зашифровані нотатки по проєктах. Пишете як у звичайному txt, а рядки, які не можна загубити, позначаєте тегом.
</p>

<p align="center">
  <a href="https://github.com/byhaskell/zarubka/releases/latest"><img src="https://img.shields.io/github/v/release/byhaskell/zarubka?label=%D0%B2%D0%B5%D1%80%D1%81%D1%96%D1%8F&color=2f6f5e" alt="Остання версія" /></a>
  <a href="https://github.com/byhaskell/zarubka/releases"><img src="https://img.shields.io/github/downloads/byhaskell/zarubka/total?label=%D0%B7%D0%B0%D0%B2%D0%B0%D0%BD%D1%82%D0%B0%D0%B6%D0%B5%D0%BD%D1%8C&color=2f6f5e" alt="Завантаження" /></a>
  <a href="https://github.com/byhaskell/zarubka/stargazers"><img src="https://img.shields.io/github/stars/byhaskell/zarubka?style=flat&color=e0a043" alt="Зірки на GitHub" /></a>
  <a href="https://github.com/byhaskell/zarubka/actions/workflows/release.yml"><img src="https://github.com/byhaskell/zarubka/actions/workflows/release.yml/badge.svg" alt="Release" /></a>
  <a href="https://github.com/byhaskell/zarubka/actions/workflows/ci.yml"><img src="https://github.com/byhaskell/zarubka/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/byhaskell/zarubka/actions/workflows/security.yml"><img src="https://github.com/byhaskell/zarubka/actions/workflows/security.yml/badge.svg" alt="Security" /></a>
  <a href="https://github.com/byhaskell/zarubka/actions/workflows/codeql.yml"><img src="https://github.com/byhaskell/zarubka/actions/workflows/codeql.yml/badge.svg" alt="CodeQL" /></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/byhaskell/zarubka"><img src="https://api.scorecard.dev/projects/github.com/byhaskell/zarubka/badge" alt="OpenSSF Scorecard" /></a>
  <a href="https://www.bestpractices.dev/projects/17452"><img src="https://www.bestpractices.dev/projects/17452/badge" alt="OpenSSF Best Practices" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/byhaskell/zarubka?label=%D0%BB%D1%96%D1%86%D0%B5%D0%BD%D0%B7%D1%96%D1%8F&color=2f6f5e" alt="Ліцензія MIT" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/macOS%20%7C%20Windows%20%7C%20Linux-555?logo=electron&logoColor=white" alt="macOS, Windows, Linux" />
  <img src="https://img.shields.io/badge/AES--256--GCM-scrypt-2f6f5e?logo=letsencrypt&logoColor=white" alt="AES-256-GCM і scrypt" />
  <img src="https://img.shields.io/badge/Touch%20ID-Secure%20Enclave-2f6f5e?logo=apple&logoColor=white" alt="Touch ID через Secure Enclave" />
  <img src="https://img.shields.io/badge/%D1%80%D0%B5%D0%BB%D1%96%D0%B7%D0%B8-SHA256%20%C2%B7%20attestation%20%C2%B7%20SBOM-2f6f5e?logo=githubactions&logoColor=white" alt="Релізи з SHA256SUMS, атестацією та SBOM" />
  <img src="https://img.shields.io/badge/%D0%B1%D0%B5%D0%B7%20%D1%85%D0%BC%D0%B0%D1%80%D0%B8-%D0%BB%D0%B8%D1%88%D0%B5%20%D0%BD%D0%B0%20%D0%B2%D0%B0%D1%88%D0%BE%D0%BC%D1%83%20%D0%B4%D0%B8%D1%81%D0%BA%D1%83-555" alt="Без хмари, лише на вашому диску" />
  <a href="https://github.com/byhaskell/zarubka/commits/main"><img src="https://img.shields.io/github/last-commit/byhaskell/zarubka?label=%D0%BE%D1%81%D1%82%D0%B0%D0%BD%D0%BD%D1%96%D0%B9%20%D0%BA%D0%BE%D0%BC%D1%96%D1%82&color=555" alt="Останній коміт" /></a>
</p>

<p align="center">
  <a href="https://byhaskell.github.io/zarubka/"><b>Сторінка завантаження</b></a> ·
  <a href="#завантаження">Файли</a> ·
  <a href="#доступ-і-захист">Як захищено</a> ·
  <a href="docs/security.md">Модель загроз</a> ·
  <a href="SECURITY.md">Повідомити про вразливість</a>
</p>

![Вікно Zarubka: проєкти й субпроєкти ліворуч, текст праворуч; доступи сховані крапками, біля них кнопки копіювання](site/screenshot.jpg)

Кожен проєкт — один суцільний текст, як звичайний md- чи txt-файл. Окремі рядки можна позначити тегом («доступи», «ідея», будь-який свій) або зробити задачею, а потім одним кліком побачити всі задачі чи всі доступи з усіх проєктів. Нотатки зберігаються лише на вашому комп'ютері й зашифровані. Без хмари, акаунтів і телеметрії.

## Чим корисна

- **Теги біля рядків.** `#доступи` біля назви сервера забирає під тег увесь блок до порожнього рядка. Клік на тезі показує такі блоки з усіх проєктів.
- **Задачі прямо в тексті.** `- [ ]` стає чекбоксом, а список «Задачі» збирає невиконане з усіх проєктів і субпроєктів.
- **Паролі не світяться на екрані.** Значення в блоках `#доступи` показуються крапками, кнопка `⧉` копіює їх, а через хвилину буфер обміну очищується.
- **Субпроєкти, кошик на 30 днів, Cmd+K** для переходу до проєкту, пошук і заміна.
- **Щоденний зашифрований автобекап** у вибрану теку, наприклад в iCloud Drive.
- **Touch ID через Secure Enclave.** Ключ сховища загорнутий апаратним ключем, який не покидає чип.
- **Блокується сама:** після бездіяльності, при блокуванні екрана, перед сном. Навіть коли вікно зависло.
- **Ховається від демонстрації екрана.** На Windows Zoom, Meet і записи екрана бачать замість Zarubka порожнє вікно.
- **Перевірювані релізи.** До кожного файлу є SHA-256, атестація GitHub про походження збірки та SBOM.

| Усі доступи з усіх проєктів | Задачі з усіх проєктів | Вхід через Touch ID |
|---|---|---|
| ![Список блоків з тегом доступи з різних проєктів](site/screenshot-tags.jpg) | ![Список невиконаних задач з різних проєктів і субпроєктів](site/screenshot-tasks.jpg) | ![Екран входу з полем майстер-пароля і кнопкою Touch ID](site/screenshot-lock.jpg) |

## Завантаження

Остання версія: [сторінка завантаження](https://byhaskell.github.io/zarubka/) або [GitHub Releases](https://github.com/byhaskell/zarubka/releases/latest).

| Система | Файл |
|---|---|
| macOS, Apple Silicon | [Zarubka-mac-arm64.dmg](https://github.com/byhaskell/zarubka/releases/latest/download/Zarubka-mac-arm64.dmg) |
| macOS, Intel | [Zarubka-mac-x64.dmg](https://github.com/byhaskell/zarubka/releases/latest/download/Zarubka-mac-x64.dmg) |
| Windows | [Zarubka-windows-setup.exe](https://github.com/byhaskell/zarubka/releases/latest/download/Zarubka-windows-setup.exe) |
| Linux | [AppImage](https://github.com/byhaskell/zarubka/releases/latest/download/Zarubka-linux.AppImage), [deb](https://github.com/byhaskell/zarubka/releases/latest/download/Zarubka-linux.deb) |

Збірки не підписані сертифікатом розробника, тому система попередить при першому запуску:

- **macOS:** перетягніть Zarubka в «Програми» й спробуйте відкрити. Коли macOS скаже, що не може перевірити розробника, натисніть «Готово», відкрийте Системні параметри → Приватність і безпека й унизу натисніть «Усе одно відкрити». Або одним рядком у Терміналі: `xattr -dr com.apple.quarantine /Applications/Zarubka.app`.
- **Windows:** у вікні SmartScreen — «Докладніше» → «Однаково запустити».
- **Linux:** `chmod +x Zarubka-linux.AppImage`.

## Перший запуск

1. Задайте майстер-пароль (щонайменше 8 символів).
2. Збережіть **ключ відновлення** — рядок вигляду `ABCD-EFGH-…`. Без пароля й без цього ключа відкрити нотатки неможливо, ні вам, ні комусь іншому.
3. На macOS програма запропонує входити через Touch ID.
4. Можна одразу імпортувати наявні md/txt-файли: кожен файл стане проєктом з тією самою назвою.

## Нотатки

### Проєкти

- «+» у боковій панелі створює проєкт і одразу просить назву (Enter — зберегти).
- «⋯» біля проєкту: новий субпроєкт, перейменувати, перемістити, експорт, видалити. Подвійний клік на назві теж перейменовує.
- **Субпроєкти** — проєкти всередині проєкту, наприклад «Доступи» чи «Обговорення». Вкладеність — один рівень. «Перемістити в…» робить проєкт субпроєктом іншого або виносить субпроєкт нагору.
- **Кошик**: видалений проєкт разом із субпроєктами 30 днів лежить у кошику (пункт у бічній панелі), звідки його можна відновити.
- **Cmd+K** (Ctrl+K) — швидкий перехід до проєкту за назвою; **Cmd+F** — пошук і заміна в поточному проєкті.
- Текст зберігається сам через секунду після останньої зміни. Біля назви проєкту видно стан: «Чернетка» — є незбережені зміни, «Збережено» — усе на диску.
- Markdown підсвічується, але лишається звичайним текстом. Підсвітку можна вимкнути: Налаштування → Редактор.

### Теги

Тег — слово з `#` у рядку: `#доступи`, `#ідея`, `#сервер-1`. Починається з літери, далі літери, цифри, `_` або `-`. Великі й малі літери не розрізняються.

Тег діє на свій рядок і на всі наступні **до першого порожнього рядка**:

```
staging #доступи     ← тег
host: 10.0.0.5       ← теж під тегом
user: deploy         ← теж під тегом

інша думка           ← вже ні
```

Не вважаються тегами `#` усередині слова чи посилання (`a#b`, `site.com/#anchor`), `#123` і заголовок `# Назва`.

Ставити тег можна вручну або кліком на полі ліворуч від рядка: відкриється меню з усіма тегами і пунктом «Новий тег…». Повторний вибір тегу прибирає його.

Біля рядків видно позначки: іконка тегу на рядку з тегом і кольорова смужка вздовж його блоку. Іконку й колір будь-якого тегу можна змінити в налаштуваннях.

### Доступи на екрані

У блоках `#доступи` значення після `:` показуються як `••••••••` (рядок без `:` ховається повністю). Значення видно, коли навести мишу на рядок або поставити в нього курсор. Кнопка `⧉` у кінці рядка копіює значення; через хвилину воно зникає з буфера обміну.

### Задачі

Задача — рядок, що починається з `- [ ] ` (або `* [ ] `, `[ ] `). Виконана — `- [x] `.

- Клік на чекбоксі біля рядка відмічає задачу виконаною: рядок закреслюється й лишається в тексті.
- Пункт «Задачі» в боковій панелі показує невиконані задачі з усіх проєктів; перемикач — виконані.
- Відмітити задачу можна прямо в цьому списку.

### Пошук і переходи

Пошук у боковій панелі шукає текст у всіх проєктах без урахування регістру. Клік на результаті, задачі чи рядку з тегом відкриває проєкт на цьому рядку.

## Імпорт і експорт

**Імпорт** (кнопка «Імпорт…»):
- `.md`, `.txt` у UTF-8 або Windows-1251 — кожен файл стає проєктом; після імпорту програма запропонує перемістити оригінали в кошик.
- `.zrbx` — зашифрований файл експорту, потрібен його пароль.

Імпортовані проєкти додаються до наявних. Якщо назва вже зайнята, додається «(імпорт)».

**Експорт проєкту** (кнопка «Експорт…» над текстом) — разом із його субпроєктами:
- Markdown — відкривається будь-де, без захисту; кожен субпроєкт іде розділом `## Назва` після тексту проєкту;
- `.zrbx` — зашифрований файл з паролем, який ви задаєте при експорті; відкривається лише в Zarubka і при імпорті відновлює субпроєкти.

Блоки з вибраними тегами не потрапляють в експорт. `#доступи` вибрано за замовчуванням.

**Автобекап**: Налаштування → Автобекап → вибрати теку (наприклад, у iCloud Drive). Раз на день туди кладеться зашифрована копія сховища, зберігаються останні 14. Відкрити копію: «Імпорт» → зашифрований файл → майстер-пароль на момент бекапу.

**Бекап усіх проєктів**: Налаштування → «Бекап усіх проєктів…». Створює `.zrbx` з усім вмістом без винятків. Зберігайте його поза цим диском: нотатки існують лише на одному комп'ютері.

## Доступ і захист

- Усі нотатки лежать в одному зашифрованому файлі `vault.zrb`:
  - macOS: `~/Library/Application Support/Zarubka`
  - Windows: `%APPDATA%\Zarubka`
  - Linux: `~/.config/Zarubka`
- Без пароля чи ключа відновлення вміст файлу прочитати неможливо: шифрування AES-256-GCM, ключ виводиться з пароля через scrypt.
- **Забули пароль:** «Забув пароль» на екрані входу → ключ відновлення → новий пароль. Після цього програма видасть **новий** ключ відновлення, а старий перестане діяти.
- **Автоблокування:**
  - після 10 хвилин без дій (змінюється в налаштуваннях, 1–240 хв);
  - при блокуванні екрана й переході комп'ютера в сон;
  - вручну — кнопка «Заблокувати».
- Закриття вікна лише ховає його: програма лишається в верхній панелі macOS (на Windows і Linux — у треї). З меню іконки можна одразу відкрити будь-який проєкт, заблокувати програму або завершити її. Поки програма заблокована, у меню лише «Розблокувати…»: назви проєктів зашифровані.
- **Cmd+Shift+Space** (Ctrl+Shift+Space) показує або ховає Zarubka з будь-якої програми; вимикається в налаштуваннях.
- Завершити програму: Cmd+Q, меню програми або «Завершити» в меню іконки. Перед виходом усе зберігається.
- Приховане вікно лишається розблокованим до автоблокування або блокування екрана.
- **Touch ID** (macOS 13+, Mac з Apple Silicon або чипом T2) запитується сам щоразу, коли з'являється екран входу. Ключ сховища загорнутий ключем у Secure Enclave, яким macOS дозволяє скористатися лише після відбитка пальця. Скопійований файл без цього Mac і вашого відбитка нічого не дає.
- Якщо додати або видалити відбиток у системі, ключ Touch ID стає недійсним: програма попросить пароль і запропонує увімкнути Touch ID знову. Нотатки при цьому не губляться.
- На Windows і Linux вхід поки що лише за паролем.

### Що ще під капотом

- **Жодного мережевого запиту.** Content-Security-Policy забороняє вікну з'єднання (`connect-src 'none'`), оновлень і телеметрії немає.
- **Ізольоване вікно.** Інтерфейс працює в пісочниці Chromium без доступу до Node.js. Основний процес приймає команди лише від власної сторінки програми, перевіряє тип і довжину кожного аргументу, а шлях до файлу ніколи не бере з інтерфейсу, лише з власних діалогів.
- **Захищений бінарник.** Electron Fuses вимикають запуск як Node.js, `NODE_OPTIONS` і налагоджувач. Код завантажується тільки з архіву самої програми (`app.asar`), а його хеш вбудований у програму: підмінений архів не запуститься.
- **Прихована від запису екрана.** Вікно позначене як закрите для захоплення (Налаштування → Запис екрана). На Windows це працює надійно; на macOS 15 і новіших частина програм запису все одно бачить вікно, бо Apple не дає це заборонити.
- **Ключі не лишаються в пам'яті.** Після блокування ключ сховища й проміжні ключі затираються нулями, буфер обміну з ключем відновлення очищується.
- **Файли бачите лише ви.** Тека даних має права `700`, сховище, ключ Touch ID, експорт і ключ відновлення — `600`.
- **Запис без втрат.** Сховище записується атомарно через тимчасовий файл з `fsync`, а залишки після збою прибираються при старті. Пошкоджений чи підроблений файл не відкриється: кожне поле перевіряється до розшифрування, а дані — після.
- **Перевірено тестами:** криптоконтейнер, сесія, валідація IPC, імпорт, Touch ID-помічник і автоблокування покриті тестами. Тести, lint і typecheck проходять на кожен коміт і PR.
- **Перевіряють незалежні інструменти.** Кожен коміт аналізують CodeQL (код і workflow), zizmor (безпека GitHub Actions), gitleaks (секрети) і `npm audit`. OpenSSF Scorecard щотижня оцінює, як захищений сам репозиторій і процес збирання, і публікує оцінку на [scorecard.dev](https://scorecard.dev/viewer/?uri=github.com/byhaskell/zarubka).

- **Без замка на дані.** Формат сховища відкрито описаний у [docs/vault-format.md](docs/vault-format.md), а [розшифровувач на Python](tools/zarubka-decrypt.py) на ~120 рядків відкриває сховище, бекап чи експорт без Zarubka. Будь-хто може перевірити, що у файлі немає нічого, крім описаного.

Докладно про модель загроз і обмеження — у [docs/security.md](docs/security.md). Знайшли вразливість? Напишіть приватно, як описано в [SECURITY.md](SECURITY.md).

## Перевірка завантаженого файлу

До кожного релізу додано `SHA256SUMS.txt`, SBOM (`zarubka-sbom.cdx.json`) і атестацію GitHub про те, що файл зібраний workflow цього репозиторію:

```bash
shasum -a 256 -c SHA256SUMS.txt --ignore-missing
gh attestation verify Zarubka-mac-arm64.dmg --repo byhaskell/zarubka
```

## Розробка

Запуск з коду, тести, збірка інсталяторів і випуск версій описані в [docs/build.md](docs/build.md). Як повідомити про помилку чи запропонувати зміну — у [CONTRIBUTING.md](CONTRIBUTING.md), що змінилося у версіях — у [CHANGELOG.md](CHANGELOG.md).

## In English

Zarubka is an encrypted, local-only notes app for macOS, Windows and Linux. Each project is one plain-text note; tags such as `#credentials` mark a line and the block below it, `- [ ]` lines become tasks, and one click lists every task or tagged block across all projects. Notes are encrypted with AES-256-GCM under a scrypt-derived key and never leave your computer. The UI is in Ukrainian; bug reports and pull requests in English are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). The vault format is documented in [docs/vault-format.md](docs/vault-format.md).

## Ліцензія

[MIT](LICENSE)
