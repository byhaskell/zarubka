# Безпека

## Як повідомити про вразливість

Не відкривайте публічний issue. Надішліть приватний звіт через GitHub: [Report a vulnerability](https://github.com/byhaskell/zarubka/security/advisories/new).

Що допоможе розібратися швидше:

- версія Zarubka і система;
- кроки, щоб відтворити, або proof of concept;
- що саме може зробити зловмисник і за яких умов.

Ми підтвердимо отримання протягом 7 днів, а після виправлення випустимо нову версію й опублікуємо advisory з подякою автору звіту, якщо він не проти.

## Підтримувані версії

Виправлення виходять лише в останній версії. Перед звітом перевірте, що проблема є в [останньому релізі](https://github.com/byhaskell/zarubka/releases/latest).

## Що входить у модель загроз

Модель загроз, механізми захисту й відомі обмеження описані в [docs/security.md](docs/security.md). Особливо цікаві:

- читання нотаток без пароля, ключа відновлення чи Touch ID;
- обхід автоблокування;
- виконання коду або доступ до файлів з інтерфейсу (renderer) через IPC;
- підробка релізу, яка проходить перевірку `SHA256SUMS.txt` чи атестації.

Поза моделлю: шкідлива програма, що вже працює під вашим користувачем, поки сховище розблоковане, і фізичний доступ до розблокованого комп'ютера.

## English

Please report vulnerabilities privately via [GitHub Security Advisories](https://github.com/byhaskell/zarubka/security/advisories/new), not in public issues. We acknowledge reports within 7 days and fix them in the latest release. The threat model is in [docs/security.md](docs/security.md).
