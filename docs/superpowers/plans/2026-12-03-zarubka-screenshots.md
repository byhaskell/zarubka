# Скриншоти в нотатках — план реалізації

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cmd/Ctrl+V вставляє скриншот у нотатку; він зберігається зашифрованим у `vault.zrb` і показується під рядком-посиланням.

**Architecture:** Картинки — WebP у base64 у новому полі `VaultData.attachments` (id = 16 hex SHA-256). У тексті — `![](att:<id>)`. Чисті функції для посилань у `src/shared/attachments.ts`; main перевіряє поле, прибирає непотрібні картинки при розблокуванні й переносить їх в `.zrbx`; renderer стискає вставлене й малює блокові віджети CodeMirror.

**Tech Stack:** Electron 45, React 19, CodeMirror 6, vitest + Testing Library (jsdom), fast-check, Biome.

**Spec:** [docs/superpowers/specs/2026-12-03-zarubka-screenshots-design.md](../specs/2026-12-03-zarubka-screenshots-design.md)

## Global Constraints

- Посилання: `![](att:<id>)`, id — `^[0-9a-f]{16}$` (перші 16 hex SHA-256 від байтів WebP).
- Стиснення: WebP, якість 0.9; ширина понад 2560 px зменшується пропорційно до 2560; вхід > 20 МБ або результат > 4 МБ → помилка «Картинка завелика».
- Вставка картинки лише коли в буфері є `image/*` і **немає** `text/plain`.
- Показ: ширина до ширини редактора, висота до 480 px; відсутній id → «Картинку не знайдено».
- Перевірка в main: ключі `^[0-9a-f]{16}$`, значення — канонічний base64 (`decodeBase64` не `null`) довжиною до 6 МБ символів, не більше 10 000 записів.
- `.zrbx` при імпорті читається з лімітом `MAX_VAULT_BYTES` (256 МБ); ліміт md/txt (`MAX_IMPORT_BYTES`, 64 МБ разом) не змінюється.
- Без кешування, повторного використання результатів перевірки чи окремих каналів синхронізації.
- Покриття 100% за statements, branches, functions, lines; без `v8 ignore` і без заглушок лінтера.
- Тексти інтерфейсу українською; коментарі в коді лише там, де причину не видно з коду.
- Кожна задача — окремий підписаний коміт (`git commit -s`), без пушу.

## Review Focus

- Копія з Word/Excel/браузера (у буфері текст і картинка разом) вставляється як текст, не як картинка. → Task 4, тест `pasting text with an image alongside inserts the text`.
- Скриншот у блоці `#доступи` розмитий, доки курсор чи миша не на його рядку, а рядок-посилання не маскується й не має кнопки копіювання. → Task 1 (`secretRanges`), Task 4 (розмиття).
- Видалити рядок, а потім Undo: картинка повертається, бо прибирання йде лише при розблокуванні. → Task 4, тест `undo after deleting the reference line shows the image again`.
- Бекап усіх проєктів зі скриншотами понад 64 МБ імпортується назад. → Task 2, тест `an encrypted export larger than 64 MB still imports`.
- Імпорт `.zrbx` з картинкою, id якої вже є у сховищі, не перезаписує наявну. → Task 5, тест у `tests/shared/projects.test.ts`.

---

### Task 1: Спільні функції посилань і секрети

**Files:**
- Create: `src/shared/attachments.ts`
- Modify: `src/shared/types.ts` (тип `Attachments`, поле `VaultData.attachments?`), `src/shared/secrets.ts:10-31`
- Test: `tests/shared/attachments.test.ts`, `tests/shared/secrets.test.ts`, `tests/shared/fuzz.test.ts`

**Interfaces:**
- Produces (`src/shared/types.ts`): `export type Attachments = Record<string, string>`; `VaultData.attachments?: Attachments` з JSDoc «Missing in vaults from before 0.6: no images».
- Produces (`src/shared/attachments.ts`):
  - `ATTACHMENT_ID = /^[0-9a-f]{16}$/`
  - `attachmentRef(id: string): string` → `` `![](att:${id})` ``
  - `attachmentIds(text: string): string[]` — id з усіх `![…](att:<id>)` у тексті, у порядку появи, без повторів.
  - `blankAttachmentRefs(line: string): string` — кожне посилання замінено пробілами тієї самої довжини (колонки не зсуваються).
  - `pickAttachments(all: Attachments, texts: string[]): Attachments` — лише ті, на які посилаються `texts` і які є в `all`.
  - `pruneAttachments(data: VaultData): VaultData` — лишає картинки, на які посилаються `projects` і `trash`; без поля `attachments` повертає `data` як є.
  - `inlineAttachments(markdown: string, all: Attachments): string` — `att:<id>` з відомим id → `data:image/webp;base64,<…>`; невідомі лишаються.

- [ ] **Step 1: Write the failing tests** у `tests/shared/attachments.test.ts`:
  - `attachmentIds finds every reference once`: `attachmentIds('a ![](att:0123456789abcdef) b ![x](att:0123456789abcdef)\n![](att:fedcba9876543210)')` → `['0123456789abcdef', 'fedcba9876543210']`; `attachmentIds('![](att:XYZ)')` → `[]`.
  - `blankAttachmentRefs keeps columns`: `blankAttachmentRefs('vpn: ![](att:0123456789abcdef)')` → `'vpn: ' + ' '.repeat(27)`.
  - `pickAttachments keeps only referenced and known images`.
  - `pruneAttachments drops images nothing points to, keeps those in the trash`; `pruneAttachments(dataWithoutAttachments)` повертає той самий об'єкт (`toBe`).
  - `inlineAttachments embeds known images as data URIs`: `'![](att:0123456789abcdef)'` з `{ '0123456789abcdef': 'AAAA' }` → `'![](data:image/webp;base64,AAAA)'`; невідомий id лишається.
- [ ] **Step 2:** `npx vitest run tests/shared/attachments.test.ts` — FAIL (модуля немає).
- [ ] **Step 3:** Реалізувати `src/shared/attachments.ts` і тип у `types.ts`. Регулярний вираз посилання: `/!\[[^\]\n]*\]\(att:([0-9a-f]{16})\)/g`.
- [ ] **Step 4: Failing tests for secrets** у `tests/shared/secrets.test.ts`:
  - `an image line in a #доступи block is not a secret`: `secretRanges('srv #доступи\n![](att:0123456789abcdef)\nvpn: ![](att:0123456789abcdef)\npass: x')` → лише діапазон для `pass: x` (рядок 3, value `'x'`).
- [ ] **Step 5:** У `secretRanges` шукати двокрапку й значення в `blankAttachmentRefs(text)` замість `text`; `value` — зріз оригінального `text` за тими самими `from`/`to`.
- [ ] **Step 6:** У `tests/shared/fuzz.test.ts` додати шматок `'![](att:0123456789abcdef)'` до генератора `piece` і властивість `secret values never contain an image reference that fills the whole value`: для кожного діапазону `r.value` не дорівнює посиланню.
- [ ] **Step 7:** `npx vitest run tests/shared` — PASS; `npx biome check src/shared tests/shared` — чисто.
- [ ] **Step 8: Commit** — `git commit -s -m "feat: attachment references in note text"`.

### Task 2: Main — перевірка, прибирання, імпорт і експорт

**Files:**
- Modify: `src/main/validate.ts`, `src/main/session.ts:132-137`, `src/main/files.ts:114-162`, `src/main/ipc.ts:198-210`, `src/shared/types.ts` (`ZarubkaApi`)
- Test: `tests/main/validate.test.ts`, `tests/main/session.test.ts`, `tests/main/files.test.ts`, `tests/main/ipc-handlers.test.ts`, `tests/main/fuzz.test.ts`

**Interfaces:**
- Consumes: `ATTACHMENT_ID`, `pruneAttachments` (Task 1); `decodeBase64` (`src/main/vault/crypto.ts`).
- Produces (`validate.ts`): `MAX_ATTACHMENT_CHARS = 6 * 1024 * 1024`, `MAX_ATTACHMENTS = 10_000`, `isAttachments(v: unknown): v is Attachments`. `isVaultData` і `isExportData` приймають `optional(v.attachments, isAttachments)`.
- Produces (`ZarubkaApi`): `importEncrypted(password: string): Promise<{ projects: ProjectText[]; attachments: Attachments } | null>`; `exportEncrypted(name: string, projects: ProjectText[], attachments: Attachments, password: string): Promise<boolean>`.

- [ ] **Step 1: Failing tests** у `validate.test.ts`: `isAttachments` приймає `{ '0123456789abcdef': 'AAAA' }`; відкидає ключ `'XYZ'`, неканонічний base64 `'AAA'`, рядок довший за `MAX_ATTACHMENT_CHARS`, `MAX_ATTACHMENTS + 1` записів, масив, `null`; `isVaultData` з `attachments: { bad: 1 }` → `false`, без поля → `true`.
- [ ] **Step 2:** Реалізувати; тести PASS.
- [ ] **Step 3: Failing test** у `session.test.ts`: `unlock drops images nothing points to` — сховище, збережене з `attachments` на дві картинки, з яких проєкт посилається на одну; після `lock()` і `unlockWithPassword` у даних лише вона.
- [ ] **Step 4:** У `Session.open` повертати `pruneAttachments(checkedData(c, dek))`. Тест PASS.
- [ ] **Step 5: Failing tests** у `files.test.ts`: експорт з `attachments` і імпорт назад повертає `{ projects, attachments }`; `an encrypted export larger than 64 MB still imports` (стиснення не потрібне: дані з одним рядком base64 на ~65 МБ символів у кількох записах до `MAX_ATTACHMENT_CHARS`); старий `.zrbx` без поля імпортується з `attachments: {}`.
- [ ] **Step 6:** `exportEncrypted(win, name, projects, attachments, password)` пише `{ projects, attachments }`; `importEncrypted` читає з `readContainer(path, MAX_VAULT_BYTES)` і повертає `{ projects, attachments: data.attachments ?? {} }`. Тести PASS.
- [ ] **Step 7:** IPC `exportEncrypted` перевіряє четвірку `[name, projects, attachments, password]` (`isAttachments` для третього); тест у `ipc-handlers.test.ts`, що невалідні `attachments` дають `Invalid arguments`. Оновити preload-тест, якщо він перелічує аргументи.
- [ ] **Step 8:** У `tests/main/fuzz.test.ts` додати `isAttachments` до властивості `shape checks never throw on arbitrary JSON`.
- [ ] **Step 9:** `npx vitest run tests/main` PASS; `npm run typecheck:node`; Biome.
- [ ] **Step 10: Commit** — `git commit -s -m "feat: validate, prune, export and import attachments in main"`.

### Task 3: Стиснення вставленої картинки

**Files:**
- Create: `src/renderer/src/screenshot.ts`
- Test: `tests/renderer/screenshot.test.ts`

**Interfaces:**
- Produces: `MAX_INPUT_BYTES = 20 * 1024 * 1024`, `MAX_OUTPUT_BYTES = 4 * 1024 * 1024`, `MAX_WIDTH = 2560`; `class ImageTooLarge extends Error` (повідомлення `'Картинка завелика'`); `async function toAttachment(file: Blob): Promise<{ id: string; base64: string }>`.

- [ ] **Step 1: Failing tests** з `vi.stubGlobal` для `createImageBitmap` і `OffscreenCanvas` (фейк, що запам'ятовує розмір канви й параметри `convertToBlob`):
  - `a wide screenshot is scaled to 2560 px and encoded as WebP 0.9` (вхід 5120×2880 → канва 2560×1440, `{ type: 'image/webp', quality: 0.9 }`).
  - `a narrow one keeps its size`.
  - `the id is the first 16 hex of SHA-256 of the WebP bytes` (порівняти з `createHash('sha256')` з `node:crypto`).
  - `input over 20 MB and output over 4 MB are rejected with ImageTooLarge`.
- [ ] **Step 2:** FAIL, потім реалізація: `createImageBitmap` → `OffscreenCanvas` → `drawImage` → `convertToBlob`; id через `crypto.subtle.digest('SHA-256', …)`; base64 через `btoa` по байтах. `bitmap.close()` після малювання.
- [ ] **Step 3:** PASS; Biome; `npm run typecheck:web`.
- [ ] **Step 4: Commit** — `git commit -s -m "feat: compress pasted screenshots to WebP"`.

### Task 4: Редактор — вставка, показ, розмиття, перегляд

**Files:**
- Create: `src/renderer/src/editor/attachments.ts`, `src/renderer/src/components/ImageOverlay.tsx`
- Modify: `src/renderer/src/components/Editor.tsx`, `src/renderer/src/editor/secretMask.ts` (експорт `hoverLine`), `src/renderer/src/Workspace.tsx`, `src/renderer/src/styles.css`
- Test: `tests/renderer/editor.test.tsx`, `tests/renderer/workspace.test.tsx`

**Interfaces:**
- Consumes: `attachmentIds`, `attachmentRef` (Task 1); `toAttachment`, `ImageTooLarge` (Task 3); `secretRanges`/`tagBlocks` для меж блоку `#доступи`.
- Produces (`editor/attachments.ts`): `setAttachments = StateEffect.define<Attachments>()`; `attachmentImages(onOpen: (src: string) => void): Extension` — `StateField` з блоковими віджетами (блокові декорації в CM6 можна давати лише зі `StateField`, не з `ViewPlugin`), що перебудовується на зміну документа, виділення, `hoverLine` і `setAttachments`.
- Produces (`Editor` props): `attachments: Attachments`, `onImage: (file: File) => Promise<string | null>` — id вставленої картинки або `null`, якщо не вдалося.

- [ ] **Step 1: Failing tests** в `editor.test.tsx`:
  - `a pasted image goes in on its own line` — paste з `files: [png]`, без `text/plain`; `onImage` повертає id; у `onChange` з'являється `\n![](att:<id>)\n` (курсор на непорожньому рядку) або `![](att:<id>)` (на порожньому).
  - `pasting text with an image alongside inserts the text` — `text/plain` і файл разом: `onImage` не викликано.
  - `onImage returning null inserts nothing`.
  - `a reference shows the image under its line`, `an unknown id shows "Картинку не знайдено"`.
  - `an image in a #доступи block is blurred until its line has the cursor` (клас `blurred`).
  - `clicking an image opens it full size; Escape closes it`.
  - `undo after deleting the reference line shows the image again`.
- [ ] **Step 2:** FAIL; реалізувати `editor/attachments.ts`, `ImageOverlay` (оверлей на весь екран з `<img>`, закриття по Esc і кліку), paste-обробник в `Editor` через `EditorView.domEventHandlers({ paste })`, синхронізацію `props.attachments` ефектом `setAttachments` (як `refreshStyles`).
- [ ] **Step 3: Failing tests** у `workspace.test.tsx`:
  - `a pasted screenshot is stored in attachments` — після вставки `data.attachments[id]` дорівнює base64 з `toAttachment` (мок модуля `screenshot.ts`).
  - `a too large screenshot shows "Картинка завелика"` (alert), а наступна вдала вставка прибирає повідомлення.
  - `a vault without attachments opens the editor`.
- [ ] **Step 4:** У `Workspace`: `attachments={data.attachments ?? {}}`; `onImage` викликає `toAttachment`, оновлює `data.attachments`, повертає id; на `ImageTooLarge` чи іншу помилку ставить повідомлення (`failure(err)` для інших) і повертає `null`.
- [ ] **Step 5:** Стилі: `.att-image` (max-width 100%, max-height 480px, cursor zoom-in), `.att-image.blurred` (`filter: blur(14px)`), `.att-missing`, `.image-overlay`.
- [ ] **Step 6:** `npx vitest run tests/renderer` PASS; Biome; `npm run typecheck:web`.
- [ ] **Step 7:** Ручна перевірка: `npx electron-vite dev -- --user-data-dir=/tmp/zarubka-dev`, вставити скриншот (Cmd+Shift+Ctrl+4), перевірити показ, розмиття в `#доступи`, оверлей, Undo.
- [ ] **Step 8: Commit** — `git commit -s -m "feat: paste screenshots into notes and show them inline"`.

### Task 5: Імпорт і експорт у діалогах

**Files:**
- Modify: `src/shared/projects.ts` (`withImported`), `src/renderer/src/components/ImportDialog.tsx`, `src/renderer/src/components/ExportDialog.tsx`
- Test: `tests/shared/projects.test.ts`, `tests/renderer/dialogs.test.tsx`

**Interfaces:**
- Consumes: `pickAttachments`, `inlineAttachments` (Task 1); нові сигнатури `importEncrypted`/`exportEncrypted` (Task 2).
- Produces: `withImported(data: VaultData, imported: ProjectText[], attachments: Attachments = {}): VaultData` — до наявних додаються лише нові id (`{ ...attachments, ...data.attachments }`).

- [ ] **Step 1: Failing tests:** `withImported keeps an existing image when the import has the same id`; у `dialogs.test.tsx` — експорт проєкту в `.zrbx` передає лише картинки його проєктів після вирізання виключених тегів; бекап усіх проєктів — усі картинки, на які посилаються проєкти й кошик; експорт у Markdown містить `data:image/webp;base64,`; імпорт додає картинки до сховища.
- [ ] **Step 2:** FAIL, реалізація, PASS.
- [ ] **Step 3:** `npm run test:coverage` — 100% за всіма метриками; `npm run lint`; `npm run typecheck`.
- [ ] **Step 4: Commit** — `git commit -s -m "feat: carry screenshots through export and import"`.

### Task 6: Документація й перевірка швидкості

**Files:**
- Modify: `docs/vault-format.md` (розділ «Decrypted data»: поле `attachments`), `README.md` (розділ «Notes»: вставка скриншотів, розмиття в `#доступи`; «Import and export»: картинки в `.zrbx` і Markdown), `docs/security.md` (таблиця механізмів: перевірка `attachments`, ліміт імпорту `.zrbx` 256 МБ)

- [ ] **Step 1:** Оновити документи.
- [ ] **Step 2: Бенчмарк.** Скрипт у scratchpad (не в репозиторії): `Session` з сховищем на 50 картинок по 300 КБ випадкового base64, 10 разів `save`, вивести середній час. Ціль — до 300 мс на Apple Silicon. Якщо більше — зупинитися й повідомити користувачу цифри, шлях збереження не змінювати.
- [ ] **Step 3:** `npm run test:coverage`, `npm run lint`, `npm run typecheck` — усе зелене.
- [ ] **Step 4: Commit** — `git commit -s -m "docs: screenshots in notes, attachments in the vault format"`.
