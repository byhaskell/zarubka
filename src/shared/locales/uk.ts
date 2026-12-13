export const uk = {
  language: {
    label: 'Мова',
    uk: 'УКР',
    en: 'ENG'
  },
  failure: 'Не вдалося: {{message}}',
  auth: {
    masterPassword: 'Майстер-пароль',
    wrongPassword: 'Невірний пароль',
    repeatPassword: 'Повторіть пароль',
    weak: 'Слабкий пароль: його можна підібрати. Надійніше 12+ символів або кілька випадкових слів.',
    tooShort: 'Пароль має містити щонайменше {{min}} символів',
    mismatch: 'Паролі не збігаються'
  },
  setup: {
    title: 'Створіть майстер-пароль',
    hint: 'Ним відкриваються всі нотатки. Без нього вміст файлу прочитати не вийде.',
    create: 'Створити сховище',
    creating: 'Створюю сховище…'
  },
  unlock: {
    open: 'Відкрити',
    opening: 'Відкриваю…',
    forgot: 'Забув пароль',
    stale:
      '{{method}} більше не відкриває сховище. Увійдіть паролем, і його можна буде увімкнути знову.',
    enableAgain: 'Увімкнути {{method}} знову?'
  },
  recover: {
    title: 'Відновлення доступу',
    key: 'Ключ відновлення',
    wrongKey: 'Ключ відновлення не підходить',
    newPassword: 'Новий майстер-пароль',
    back: 'Назад до входу',
    submit: 'Задати новий пароль',
    busy: 'Відновлюю…'
  },
  recoveryKey: {
    title: 'Ключ відновлення',
    hint: "Він знадобиться, якщо ви забудете пароль. Збережіть його поза цим комп'ютером: у менеджері паролів або на папері.",
    saveToFile: 'Зберегти у файл…',
    copy: 'Скопіювати',
    copied: 'Скопійовано. Через хвилину ключ зникне з буфера обміну.',
    noWayBack: 'Без пароля й цього ключа дані не відновити.',
    saved: 'Я зберіг ключ',
    next: 'Далі'
  },
  settings: {
    title: 'Налаштування',
    masterPassword: 'Майстер-пароль',
    currentPassword: 'Поточний пароль',
    newPassword: 'Новий пароль',
    passwordChanged: 'Пароль змінено.',
    currentWrong: 'Поточний пароль невірний',
    changePassword: 'Змінити пароль',
    changingPassword: 'Змінюю пароль…',
    recoveryKey: 'Ключ відновлення',
    oldKeyGone: 'Старий ключ більше не діє. Збережіть цей.',
    newKeyReplaces: 'Новий ключ замінить старий.',
    newKey: 'Створити новий ключ',
    creatingKey: 'Створюю ключ…',
    backupFailed: 'Останній бекап не вдався: {{error}}',
    lastBackup: 'Останній бекап: {{date}}',
    noBackups: 'Бекапів у цій теці ще немає.',
    shortcut: 'Глобальна клавіша',
    shortcutHint:
      '{{keys}} показує або ховає Zarubka, {{capture}} відкриває швидкий запис — з будь-якої програми',
    shortcutTaken: 'Комбінація зайнята іншою програмою.',
    autostart: 'Автозапуск',
    autostartHint: 'Запускати разом із системою: значок у треї, без вікна',
    openWith: 'Відкривати через {{method}}',
    screen: 'Запис екрана',
    screenHide: 'Ховати вікно від запису екрана, демонстрації й скриншотів',
    screenHint:
      'На Windows записи екрана й демонстрація в Zoom чи Meet бачать замість Zarubka порожнє вікно. На macOS 15 і новіших частина програм усе одно бачить вікно: Apple не дає це заборонити. Вимкніть, якщо треба показати нотатки на дзвінку чи зробити скриншот.',
    editor: 'Редактор',
    markdown: 'Підсвічувати Markdown: заголовки #, **жирний**, списки',
    markdownHint: 'Вимкніть, якщо вставлений текст виглядає як форматований.',
    autoBackup: 'Автобекап',
    autoBackupHint:
      'Раз на день зашифрована копія сховища кладеться в обрану теку; зберігаються останні 14. Відкривається через «Імпорт» майстер-паролем.',
    noFolder: 'Тека не вибрана: бекап вимкнено',
    changeFolder: 'Змінити теку…',
    chooseFolder: 'Вибрати теку…',
    turnOff: 'Вимкнути',
    autoLock: 'Автоблокування',
    lockAfter: 'Блокувати після',
    minutesIdle: 'хв без дій',
    tagStyle: 'Вигляд тегів',
    tagIcon: 'Іконка тегу {{tag}}',
    tagColor: 'Колір тегу {{tag}}',
    backup: 'Бекап',
    backupHint: 'Зашифрований файл з усіма проєктами. Зберігайте його поза цим диском.',
    backupAll: 'Бекап усіх проєктів…'
  },
  trash: {
    title: 'Кошик',
    empty: 'Кошик порожній.',
    deleted: 'Видалено {{date}}',
    withChildren: ', разом із субпроєктами: {{n}}',
    expires: '. Зникне через 30 днів після видалення.',
    restore: 'Відновити',
    confirmDelete: 'Видалити «{{name}}» назавжди? Відновити вже не вийде.',
    deleteForever: 'Видалити назавжди',
    emptyAll: 'Очистити кошик',
    confirmEmpty: 'Видалити все з кошика назавжди ({{n}})? Відновити вже не вийде.'
  },
  welcome: {
    damaged: 'Файл сховища пошкоджено або не читається.',
    untouched: 'Програма нічого в ньому не змінювала.',
    biometricTitle: 'Входити через {{method}}?',
    biometricHint: 'Пароль лишається запасним способом. Вимкнути можна будь-коли в налаштуваннях.',
    passwordOnly: 'Ні, лише пароль',
    enable: 'Увімкнути',
    importTitle: 'Перенести наявні нотатки?',
    importHint: 'Кожен md або txt файл стане окремим проєктом.',
    skip: 'Пропустити',
    chooseFiles: 'Вибрати файли…'
  },
  workspace: {
    newProject: 'Новий проєкт',
    saveError:
      'Не вдалося зберегти зміни: {{error}}. Текст лишається у вікні, програма повторить спробу при наступній зміні. Не закривайте програму, поки це повідомлення не зникне.',
    saved: 'Збережено',
    draft: 'Чернетка',
    export: 'Експорт…',
    tasks: 'Задачі',
    noDoneTasks: 'Виконаних задач ще немає.',
    noOpenTasks: 'Невиконаних задач немає. Задача — рядок, що починається з «- [ ]».',
    open: 'Невиконані',
    done: 'Виконані',
    noTagLines: 'Рядків з тегом #{{tag}} поки немає.',
    search: 'Пошук: {{query}}',
    nothingFound: 'Нічого не знайдено.',
    imageTooLarge: 'Картинка завелика'
  },
  common: {
    cancel: 'Скасувати',
    close: 'Закрити',
    nothingFound: 'Нічого не знайдено'
  },
  capture: {
    text: 'Що записати',
    placeholder: 'Рядок, задача «- [ ] …», дата @20.12.2026, #тег',
    project: 'Проєкт',
    hint: 'Enter — записати в проєкт, ↑↓ — вибрати проєкт, Esc — закрити',
    noProjects: 'Ще немає проєктів.'
  },
  sidebar: {
    search: 'Пошук у всіх проєктах',
    projects: 'Проєкти',
    newProject: 'Новий проєкт',
    emptyProject: 'Порожній проєкт',
    templatePlaceholder: 'Шаблон…',
    templates: 'Шаблони',
    projectName: 'Назва проєкту',
    renameHint: 'Подвійний клік: перейменувати',
    actions: 'Дії з проєктом',
    actionsFor: 'Дії з проєктом {{name}}',
    trash: 'Кошик',
    withChildren: ' разом із субпроєктами ({{n}})',
    confirmDelete: 'Видалити «{{name}}»{{extra}}? Його можна відновити з кошика протягом 30 днів.',
    empty: 'Створіть перший проєкт або імпортуйте наявні файли.',
    tags: 'Теги',
    tasks: 'Задачі',
    import: 'Імпорт',
    settings: 'Налаштування',
    lock: 'Заблокувати'
  },
  projectMenu: {
    moveTitle: 'Перемістити «{{name}}» в…',
    topLevel: 'На верхній рівень',
    nowhere: 'Немає куди перемістити',
    newSubproject: 'Новий субпроєкт',
    rename: 'Перейменувати',
    cannotNest: 'Проєкт із субпроєктами не можна вкласти в інший',
    move: 'Перемістити в…',
    makeTemplate: 'Зробити шаблоном',
    unmakeTemplate: 'Більше не шаблон',
    pin: 'Закріпити',
    unpin: 'Відкріпити',
    export: 'Експорт…',
    delete: 'Видалити'
  },
  selectionBar: {
    label: 'Дії з виділеним',
    task: 'Задача',
    taskHint: '«- [ ] » на початку рядка робить його задачею',
    tag: 'Тег',
    tagHint: '«#тег» у рядку позначає його блок аж до порожнього рядка',
    date: 'Дата',
    dateHint: '«@2026-12-20» у рядку задачі — її дата',
    day: 'День',
    secret: 'Доступ',
    secretHint: 'Рядки під «#доступи» до порожнього рядка: усе після «:» сховано',
    link: 'Посилання',
    linkHint: '«[[Назва проєкту]]» відкриває проєкт через Cmd+клік (Ctrl+клік)',
    heading: 'Заголовок',
    headingHint: '«## » на початку рядка робить його заголовком'
  },
  gutter: {
    task: 'Задача',
    remove: 'прибрати',
    newTag: 'Новий тег…',
    tagName: 'назва тегу',
    tagRule: 'Літери, цифри, «_» або «-», починається з літери',
    next: 'Наступний #{{tag}}',
    password: 'Вставити пароль'
  },
  outline: {
    title: 'Зміст',
    placeholder: 'Заголовок',
    empty: 'У проєкті немає заголовків: рядків, що починаються з «# »'
  },
  quickSwitch: {
    title: 'Перейти до проєкту',
    placeholder: 'Назва проєкту'
  },
  results: {
    overdue: 'прострочено {{count}} дн.',
    today: 'сьогодні',
    tomorrow: 'завтра',
    filter: 'Фільтр',
    done: 'Виконано',
    where: '{{project}}, рядок {{line}}',
    more: ', ще {{n}} нижче'
  },
  trashOriginals: {
    question: 'Імпортовано файлів: {{n}}. Перемістити оригінали в кошик?',
    hint: 'Їх можна буде повернути з кошика.',
    move: 'Перемістити в кошик',
    keep: 'Залишити файли'
  },
  export: {
    title: 'Експорт «{{name}}»',
    backupTitle: 'Бекап усіх проєктів',
    format: 'Формат',
    markdown: 'Markdown (.md): відкривається будь-де, без захисту',
    encrypted: 'Зашифрований файл (.zrbx): відкривається лише в Zarubka з паролем',
    exclude: 'Не включати блоки з тегами',
    backupHint:
      'Зашифрований файл з усіма проєктами без винятків. Відкривається в Zarubka через «Імпорт».',
    password: 'Пароль для файлу',
    save: 'Зберегти файл…',
    saving: 'Зберігаю…'
  },
  import: {
    title: 'Імпорт',
    damaged: 'Файл пошкоджено або це не експорт Zarubka',
    textFiles: 'Файли md/txt…',
    encrypted: 'Зашифрований файл (.zrbx)…',
    password: 'Пароль цього файлу',
    submit: 'Імпортувати',
    opening: 'Відкриваю…',
    hint: 'Проєкти додаються до наявних. Якщо назва вже є, додається «(імпорт)».',
    suffix: 'імпорт'
  },
  image: {
    close: 'Закрити картинку'
  },
  editor: {
    copyValue: 'Скопіювати значення',
    copyCode: 'Скопіювати код',
    totpSeconds: '{{n}} с',
    toggleTask: 'Позначити виконаною / невиконаною',
    imageMissing: 'Картинку не знайдено',
    openLink: '{{keys}}+клік — відкрити',
    noSuchProject: 'Немає такого проєкту',
    search: {
      Find: 'Знайти',
      Replace: 'Замінити на',
      next: 'далі',
      previous: 'назад',
      all: 'усі',
      'match case': 'регістр',
      regexp: 'регулярний вираз',
      'by word': 'ціле слово',
      replace: 'замінити',
      'replace all': 'замінити всі',
      close: 'закрити',
      'current match': 'поточний збіг',
      'on line': 'у рядку',
      'Go to line': 'Перейти до рядка',
      go: 'перейти',
      'replaced match on line $': 'замінено збіг у рядку $',
      'replaced $ matches': 'замінено збігів: $',
      'Control character': 'Керівний символ',
      'Selection deleted': 'Виділене видалено'
    }
  },
  main: {
    menu: {
      about: 'Про Zarubka',
      services: 'Служби',
      hide: 'Сховати Zarubka',
      hideOthers: 'Сховати інші',
      showAll: 'Показати всі',
      quit: 'Завершити Zarubka',
      edit: 'Редагувати',
      undo: 'Відмінити',
      redo: 'Повторити',
      cut: 'Вирізати',
      copy: 'Копіювати',
      paste: 'Вставити',
      selectAll: 'Вибрати все',
      window: 'Вікно',
      minimize: 'Згорнути',
      zoom: 'Масштабувати',
      front: 'Усі вікна наперед',
      close: 'Закрити вікно'
    },
    tray: {
      unlock: 'Розблокувати…',
      capture: 'Швидкий запис…',
      show: 'Показати вікно',
      lock: 'Заблокувати',
      quit: 'Завершити'
    },
    dialog: {
      saveRecoveryKey: 'Зберегти ключ відновлення',
      recoveryKeyFile: 'Zarubka: ключ відновлення',
      importNotes: 'Імпорт нотаток',
      textNotes: 'Текстові нотатки',
      importEncrypted: 'Імпорт зашифрованого файлу',
      exportMarkdown: 'Експорт у Markdown',
      exportEncrypted: 'Експорт у зашифрований файл',
      backupFolder: 'Тека для автобекапу'
    },
    error: {
      tooManyFiles: 'За раз можна імпортувати до {{max}} файлів',
      fileTooBig: '{{name}}: файл більший за {{mb}} МБ',
      filesTooBig: 'Разом файли більші за {{mb}} МБ'
    },
    touchId: {
      reason: 'відкрити нотатки',
      sealFailed: 'Touch ID: ключ у Secure Enclave не створився',
      helloFailed: 'Windows Hello: ключ не створено'
    }
  }
} as const

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> }

/** The shape every language must fill: the same keys as `uk`, any text. */
export type Translation = Widen<typeof uk>
