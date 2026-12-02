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
| macOS | `npm run build:mac` | `Zarubka-mac-arm64.dmg`, `Zarubka-mac-x64.dmg` |
| Windows | `npm run build:win` | `Zarubka-windows-setup.exe` |
| Linux | `npm run build:linux` | `Zarubka-linux.AppImage`, `Zarubka-linux.deb` |

Кожну збірку робіть на тій самій ОС (або в GitHub Actions, див. нижче).

## Підпис для macOS і Touch ID

За замовчуванням macOS-збірка підписується ad-hoc (`identity: '-'` у [electron-builder.yml](../electron-builder.yml)). Такий підпис цілий, тому macOS дозволяє відкрити програму через «Приватність і безпека», але він змінюється з кожною збіркою.

Touch ID відмикає ключ, який `safeStorage` тримає в Keychain. macOS дає доступ до цього елемента Keychain лише програмі з тим самим підписом, тож після оновлення ad-hoc збірки Touch ID перестане працювати: програма попросить пароль і запропонує ввімкнути Touch ID знову. Дані при цьому не губляться.

Щоб Touch ID переживав оновлення, підписуйте всі версії одним самопідписаним сертифікатом:

1. Keychain Access → Certificate Assistant → Create a Certificate…
2. Name: `Zarubka Self-Signed`, Identity Type: Self Signed Root, Certificate Type: Code Signing.
3. Збирайте з ним: `npm run build:mac -- -c.mac.identity="Zarubka Self-Signed"`.

Не створюйте сертифікат заново між версіями: новий сертифікат — це новий підпис.

Для GitHub Actions експортуйте цей сертифікат з Keychain у `.p12` (з паролем) і додайте секрети репозиторію:

- `CSC_LINK`: вміст `.p12` у base64 (`base64 -i zarubka.p12 | pbcopy`);
- `CSC_KEY_PASSWORD`: пароль від `.p12`.

Якщо секрет `CSC_LINK` заданий, CI підписує збірку сертифікатом «Zarubka Self-Signed», інакше — ad-hoc.

Попередження Gatekeeper при першому запуску не прибирає жоден із цих варіантів: для цього потрібен платний Apple Developer ID і нотаризація.

## Перший запуск збірки без Developer ID

- **macOS:** спробуйте відкрити програму, у вікні попередження натисніть «Готово», потім Системні параметри → Приватність і безпека → «Усе одно відкрити». Або в Терміналі: `xattr -dr com.apple.quarantine /Applications/Zarubka.app`.
- **Windows:** SmartScreen → «Докладніше» → «Однаково запустити».

## Випуск версії

1. `npm version patch` (або `minor` / `major`): змінює версію в `package.json` і створює тег `vX.Y.Z`.
2. `git push --follow-tags`.
3. Workflow **Release** збирає інсталятори на macOS, Windows і Linux та публікує GitHub Release з файлами:
   `Zarubka-mac-arm64.dmg`, `Zarubka-mac-x64.dmg`, `Zarubka-windows-setup.exe`, `Zarubka-linux.AppImage`, `Zarubka-linux.deb`.
   Назви файлів не містять версії, тому посилання `releases/latest/download/<файл>` на сторінці завантаження завжди ведуть на останню версію.

## Сторінка завантаження

Сторінка лежить у `site/` і публікується workflow **Pages** при кожній зміні в `site/` (або вручну: Actions → Pages → Run workflow).

Один раз перед першою публікацією увімкніть GitHub Pages: Settings → Pages → Build and deployment → Source: **GitHub Actions**.

Адреса: https://byhaskell.github.io/zarubka/
