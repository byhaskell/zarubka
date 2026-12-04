# Zarubka: розблокування через Windows Hello

## Навіщо

На macOS сховище відкривається Touch ID, на Windows лише паролем. Користувачі з Windows мають отримати те саме: відбиток, обличчя або PIN Windows Hello замість майстер-пароля, з тим самим рівнем захисту, що й на Mac.

## Цілі

- Увімкнення, вхід, вимкнення та «застарілий ключ» працюють на Windows так само, як Touch ID на macOS. Інтерфейс уже показує назву «Windows Hello».
- Ключ сховища (DEK) можна розшифрувати лише після перевірки Windows Hello. Само по собі вікно-запит, яке можна обійти, захистом не вважається.
- Ніяких сторонніх npm-пакетів чи нативних модулів у процесі Electron.

## Не-цілі

- Linux.
- Збереження ключа в хмарі Microsoft і синхронізація між комп'ютерами.
- Зміна формату `vault.zrb`.

## Підхід (обраний користувачем)

Власний helper `zarubka-hello.exe` на C++/WinRT, як `zarubka-touchid` на macOS. Відкинуті варіанти:
- npm-пакет з UserConsentVerifier: Hello там лише «двері», а ключ лежить у DPAPI, тож його можна дістати без Hello;
- відкладення.

## Як працює

Helper використовує ключ Windows Hello з TPM (`KeyCredentialManager`, ім'я `Zarubka`). Підпис RSA PKCS#1 v1.5 детермінований. Тому підпис одного й того самого випадкового `challenge` після Hello щоразу дає той самий секрет, з якого виводиться ключ обгортки. Так само це робить KeePassXC.

Команди helper (вивід у stdout, stderr ніхто не читає):
- `available`: exit 0, якщо `KeyCredentialManager.IsSupportedAsync()`.
- `create`: `RequestCreateAsync("Zarubka", ReplaceExisting)`, що показує запит Hello. Exit 0, або 3, якщо скасовано.
- `sign`: stdin отримує challenge (32 байти), `OpenAsync("Zarubka")` → `RequestSignAsync(challenge)` (запит Hello). У stdout іде SHA-256 підпису (32 байти). Exit 3, якщо скасовано; 4, якщо ключа немає або його змінено.

Main (`biometric.ts`, гілка `win32`). Криптографія тут, у TypeScript, а не в helper, бо тут вона покрита тестами:
- **Увімкнення:**
  1. `create`;
  2. випадковий challenge;
  3. `sign` дає секрет;
  4. HKDF-SHA256(секрет, info `zarubka-hello`) дає ключ обгортки;
  5. AES-256-GCM(DEK) записується в `biometric.key` як `{v:1, challenge, box: {iv, ct, tag}}` (JSON, base64; `seal`/`open` з `vault/crypto`).

  Користувач побачить два запити Hello поспіль: створення ключа і підпис.
- **Вхід:** `sign(challenge)` → ключ обгортки → розшифрування DEK. Скасування дає `'cancelled'`. Відсутній ключ, інший підпис або зламаний файл дають `'stale'`: файл видаляється, а користувачеві пропонується ввімкнути Hello знову після входу паролем, як із Touch ID.
- **Вимкнення:** видалити `biometric.key`. Ключ Hello з TPM не видаляється. Наступне ввімкнення замінить його через `ReplaceExisting`.
- `biometricSupported()` на `win32` = helper `available` повернув 0.
- Таймаути, ліміт виводу й обнулення буферів беруться з наявного `runHelper`.

## Збірка й пакування

- `native/hello.cpp` + `native/build-hello.ps1` (`Enter-VsDevShell`): `cl /std:c++17 /permissive- /EHsc /O2 /MT hello.cpp /link WindowsApp.lib`. Збирається на windows-latest у CI та в release перед пакуванням.
- `electron-builder.yml`, `win.extraResources`: `native/build/zarubka-hello.exe` → `hello/zarubka-hello.exe`.
- Release: крок `build:hello` на Windows. Helper входить в інсталятор, який підписуватиме SignPath (коли його налаштують).

## Тести

- **TS:** helper підмінено, перевіряються:
  - формат `biometric.key`;
  - HKDF/GCM: чужий секрет дає `'stale'`;
  - коди 3 і 4;
  - видалення файлу;
  - `available`.

  Покриття лишається 100%.
- **CI (windows-latest):** helper збирається, а `zarubka-hello.exe available` завершується без падіння. Hello на раннері немає, тому результат «не підтримується».
- **Вручну на Windows** (робить користувач): увімкнути → заблокувати → увійти через Hello; скасувати запит; змінити PIN або перевстановити Hello → `'stale'`; вимкнути.

## Ризики, які має підтвердити ручна перевірка

- Запит Hello може з'явитися за вікном застосунку, бо `KeyCredentialManager` не приймає HWND. Якщо так станеться, helper отримає HWND вікна аргументом і після старту запиту підніме системне вікно запиту на передній план (як KeePassXC).
- Детермінованість підпису залежить від провайдера ключа (TPM чи програмний). Якщо підпис раптом зміниться, користувач отримає `'stale'` і просто ввімкне Hello знову. Даних це не зачіпає.
