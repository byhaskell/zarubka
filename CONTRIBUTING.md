# Участь у розвитку Zarubka

## Помилки й ідеї

- **Помилка:** відкрийте [issue](https://github.com/byhaskell/zarubka/issues/new). Напишіть версію Zarubka, систему, кроки, що ви зробили, і що сталося замість очікуваного. Не додавайте вміст нотаток, паролі чи ключ відновлення.
- **Ідея чи побажання:** теж issue, з описом, яку задачу це розв'яже.
- **Вразливість:** не в issue, а приватно, як описано в [SECURITY.md](SECURITY.md).

Усі issue й обговорення публічні й доступні для пошуку. Писати можна українською або англійською.

## Зміни в коді

1. Для великої зміни спершу відкрийте issue, щоб обговорити підхід.
2. Зробіть fork, гілку від `main` і pull request у `main`.
3. Pull request зливається після того, як проходять перевірки CI (lint, typecheck, тести, CodeQL, аудит залежностей і workflow) і його переглянув мейнтейнер.

Як запустити проєкт і зібрати інсталятори: [docs/build.md](docs/build.md).

## Вимоги до змін

- `npm run lint`, `npm run typecheck` і `npm test` проходять без помилок. Стиль коду задає [Biome](https://biomejs.dev) (`biome.json`); глушити його правила коментарями не можна, треба усунути причину.
- **Нова функціональність приходить разом з тестами** в `tests/`, а виправлена помилка — з тестом, який її відтворює.
- Формат сховища ([docs/vault-format.md](docs/vault-format.md)) змінюється лише з новим номером `version` і так, щоб старі сховища відкривалися.
- Коментар у коді — лише там, де з коду не видно причини рішення.
- Зміни, помітні користувачу, описуються в [CHANGELOG.md](CHANGELOG.md).
- Нові залежності додаються лише за потреби; GitHub Actions закріплюються повним SHA коміту.

## English

Bug reports and feature requests are welcome in English via [issues](https://github.com/byhaskell/zarubka/issues); security issues go through [SECURITY.md](SECURITY.md). Pull requests target `main` and are merged once CI (lint, typecheck, tests, CodeQL, dependency and workflow audits) passes and a maintainer has reviewed them. New functionality must come with tests in `tests/`. Setup and build instructions are in [docs/build.md](docs/build.md).
