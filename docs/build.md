# Збірка Zarubka

## Розробка

```bash
npm install
npm run dev        # програма з гарячим перезавантаженням
npm test           # юніт-тести (vitest)
npm run typecheck
npm run lint
```

Дані dev-версії лежать у звичайній теці програми (`~/Library/Application Support/Zarubka` на macOS, `%APPDATA%\Zarubka` на Windows, `~/.config/Zarubka` на Linux). Щоб не зачепити робоче сховище, запускайте dev з окремою текою: `npx electron-vite dev -- --user-data-dir=/tmp/zarubka-dev`.

## Інсталятори

| ОС | Команда | Результат у `dist/` |
|---|---|---|
| macOS | `npm run build:mac` | `Zarubka-<версія>-mac-arm64.dmg`, `…-mac-x64.dmg` |
| Windows | `npm run build:win` | `Zarubka-<версія>-win-x64.exe` |
| Linux | `npm run build:linux` | `.AppImage`, `.deb` |

Кожну збірку робіть на тій самій ОС (або в GitHub Actions, див. нижче).

## Підпис для macOS і Touch ID

Touch ID відмикає ключ, який `safeStorage` тримає в Keychain. macOS дає доступ до цього елемента Keychain лише програмі з тим самим підписом. Якщо кожна версія підписана по-різному або не підписана зовсім, після оновлення Touch ID перестане працювати: програма попросить пароль і запропонує ввімкнути Touch ID знову. Дані при цьому не губляться.

Щоб цього не було, підписуйте всі версії одним самопідписаним сертифікатом:

1. Keychain Access → Certificate Assistant → Create a Certificate…
2. Name: `Zarubka Self-Signed`, Identity Type: Self Signed Root, Certificate Type: Code Signing.
3. Збирайте з ним: `CSC_NAME="Zarubka Self-Signed" npm run build:mac`.

Не створюйте сертифікат заново між версіями: новий сертифікат — це новий підпис.

Для GitHub Actions експортуйте цей сертифікат з Keychain у `.p12` (з паролем) і додайте секрети репозиторію:

- `CSC_LINK`: вміст `.p12` у base64 (`base64 -i zarubka.p12 | pbcopy`);
- `CSC_KEY_PASSWORD`: пароль від `.p12`.

Без цих секретів macOS-збірка в CI буде без підпису.

## Перший запуск непідписаної збірки

- **macOS:** якщо з'являється «Zarubka пошкоджена» або «не вдалося перевірити розробника», виконайте `xattr -dr com.apple.quarantine /Applications/Zarubka.app` або відкрийте через правий клік → Відкрити.
- **Windows:** SmartScreen → «Докладніше» → «Однаково запустити».
