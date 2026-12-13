import type { Translation } from './uk'

export const en: Translation = {
  language: {
    label: 'Language',
    uk: 'УКР',
    en: 'ENG'
  },
  failure: 'Failed: {{message}}',
  auth: {
    masterPassword: 'Master password',
    wrongPassword: 'Wrong password',
    repeatPassword: 'Repeat password',
    weak: 'Weak password: it can be guessed. 12+ characters or a few random words are safer.',
    tooShort: 'The password must have at least {{min}} characters',
    mismatch: 'The passwords do not match'
  },
  setup: {
    title: 'Create a master password',
    hint: 'It opens all your notes. Without it nobody can read the file.',
    create: 'Create vault',
    creating: 'Creating vault…'
  },
  unlock: {
    open: 'Open',
    opening: 'Opening…',
    forgot: 'Forgot password',
    stale:
      '{{method}} no longer opens the vault. Sign in with the password, then you can turn it on again.',
    enableAgain: 'Turn {{method}} on again?'
  },
  recover: {
    title: 'Restore access',
    key: 'Recovery key',
    wrongKey: 'This recovery key does not fit',
    newPassword: 'New master password',
    back: 'Back to sign-in',
    submit: 'Set new password',
    busy: 'Restoring…'
  },
  recoveryKey: {
    title: 'Recovery key',
    hint: 'You will need it if you forget the password. Keep it off this computer: in a password manager or on paper.',
    saveToFile: 'Save to file…',
    copy: 'Copy',
    copied: 'Copied. In a minute the key leaves the clipboard.',
    noWayBack: 'Without the password and this key the data cannot be recovered.',
    saved: 'I saved the key',
    next: 'Next'
  },
  settings: {
    title: 'Settings',
    masterPassword: 'Master password',
    currentPassword: 'Current password',
    newPassword: 'New password',
    passwordChanged: 'Password changed.',
    currentWrong: 'The current password is wrong',
    changePassword: 'Change password',
    changingPassword: 'Changing password…',
    recoveryKey: 'Recovery key',
    oldKeyGone: 'The old key no longer works. Save this one.',
    newKeyReplaces: 'The new key replaces the old one.',
    newKey: 'Create a new key',
    creatingKey: 'Creating key…',
    backupFailed: 'The last backup failed: {{error}}',
    lastBackup: 'Last backup: {{date}}',
    noBackups: 'No backups in this folder yet.',
    shortcut: 'Global shortcut',
    shortcutHint: '{{keys}} shows or hides Zarubka, {{capture}} opens quick capture, from any app',
    shortcutTaken: 'Another app already uses this shortcut.',
    autostart: 'Start at login',
    autostartHint: 'Start with the system: an icon in the tray, no window',
    reminders: 'Reminders',
    remindersHint:
      'Every day at 9:00, remind me of tasks due today, overdue ones and expiring secrets',
    remindersPrivacy:
      'So that reminders also come while Zarubka is locked, only the dates of tasks and secrets are kept outside the vault, with no text. Turning this off erases them.',
    openWith: 'Open with {{method}}',
    screen: 'Screen recording',
    screenHide: 'Hide the window from screen recording, sharing and screenshots',
    screenHint:
      'On Windows, screen recordings and Zoom or Meet sharing see an empty window instead of Zarubka. On macOS 15 and later some apps still see the window: Apple does not allow blocking it. Turn this off to show your notes on a call or take a screenshot.',
    editor: 'Editor',
    markdown: 'Highlight Markdown: # headings, **bold**, lists',
    markdownHint: 'Turn this off if pasted text looks formatted.',
    autoBackup: 'Auto-backup',
    autoBackupHint:
      'Once a day an encrypted copy of the vault goes to the chosen folder; the last 14 are kept. It opens via “Import” with the master password.',
    noFolder: 'No folder chosen: backup is off',
    changeFolder: 'Change folder…',
    chooseFolder: 'Choose folder…',
    turnOff: 'Turn off',
    autoLock: 'Auto-lock',
    lockAfter: 'Lock after',
    minutesIdle: 'min idle',
    tagStyle: 'Tag style',
    tagIcon: 'Icon of tag {{tag}}',
    tagColor: 'Color of tag {{tag}}',
    backup: 'Backup',
    backupHint: 'An encrypted file with all projects. Keep it off this disk.',
    backupAll: 'Back up all projects…'
  },
  trash: {
    title: 'Trash',
    empty: 'The trash is empty.',
    deleted: 'Deleted {{date}}',
    withChildren: ', with subprojects: {{n}}',
    expires: '. It disappears 30 days after deletion.',
    restore: 'Restore',
    confirmDelete: 'Delete “{{name}}” for good? It cannot be restored.',
    deleteForever: 'Delete for good',
    emptyAll: 'Empty trash',
    confirmEmpty: 'Delete everything in the trash for good ({{n}})? It cannot be restored.'
  },
  welcome: {
    damaged: 'The vault file is damaged or unreadable.',
    untouched: 'The app has not changed anything in it.',
    biometricTitle: 'Sign in with {{method}}?',
    biometricHint: 'The password stays as a fallback. You can turn this off any time in Settings.',
    passwordOnly: 'No, password only',
    enable: 'Turn on',
    importTitle: 'Bring in existing notes?',
    importHint: 'Each md or txt file becomes its own project.',
    skip: 'Skip',
    chooseFiles: 'Choose files…'
  },
  passwords: {
    check: 'Check passwords',
    title: 'Password check',
    none: 'No repeated or weak passwords.',
    repeated: 'repeated: {{n}}',
    weak: 'weak'
  },
  workspace: {
    newProject: 'New project',
    saveError:
      'Could not save the changes: {{error}}. The text stays in the window, and the app tries again on the next change. Do not close the app until this message is gone.',
    saved: 'Saved',
    draft: 'Draft',
    export: 'Export…',
    tasks: 'Tasks',
    noDoneTasks: 'No done tasks yet.',
    noOpenTasks: 'No open tasks. A task is a line that starts with “- [ ]”.',
    open: 'Open',
    done: 'Done',
    noTagLines: 'No lines tagged #{{tag}} yet.',
    search: 'Search: {{query}}',
    nothingFound: 'Nothing found.',
    imageTooLarge: 'The image is too large'
  },
  common: {
    cancel: 'Cancel',
    close: 'Close',
    nothingFound: 'Nothing found'
  },
  capture: {
    text: 'What to write',
    placeholder: 'A line, a task "- [ ] …", a date @2026-12-20, a #tag',
    project: 'Project',
    hint: 'Enter adds it to the project, ↑↓ pick the project, Esc closes',
    noProjects: 'No projects yet.'
  },
  sidebar: {
    search: 'Search all projects',
    projects: 'Projects',
    newProject: 'New project',
    emptyProject: 'Empty project',
    templatePlaceholder: 'Template…',
    templates: 'Templates',
    projectName: 'Project name',
    renameHint: 'Double-click to rename',
    actions: 'Project actions',
    actionsFor: 'Actions for {{name}}',
    trash: 'Trash',
    withChildren: ' with its subprojects ({{n}})',
    confirmDelete: 'Delete “{{name}}”{{extra}}? You can restore it from the trash within 30 days.',
    empty: 'Create your first project or import existing files.',
    tags: 'Tags',
    tasks: 'Tasks',
    import: 'Import',
    settings: 'Settings',
    lock: 'Lock'
  },
  projectMenu: {
    moveTitle: 'Move “{{name}}” to…',
    topLevel: 'Top level',
    nowhere: 'Nowhere to move it',
    newSubproject: 'New subproject',
    rename: 'Rename',
    cannotNest: 'A project with subprojects cannot go inside another',
    move: 'Move to…',
    makeTemplate: 'Make a template',
    pin: 'Pin',
    unpin: 'Unpin',
    unmakeTemplate: 'No longer a template',
    history: 'Version history',
    export: 'Export…',
    delete: 'Delete'
  },
  selectionBar: {
    label: 'Selection actions',
    task: 'Task',
    taskHint: '"- [ ] " at the start of a line makes it a task',
    tag: 'Tag',
    tagHint: '"#tag" on a line marks its block up to the next empty line',
    date: 'Date',
    dateHint: '"@2026-12-20" on a task line is its date',
    day: 'Day',
    secret: 'Secret',
    secretHint: 'Lines under "#secrets" up to an empty line: everything after ":" is hidden',
    link: 'Link',
    linkHint: '"[[Project name]]" opens the project with Cmd+click (Ctrl+click)',
    heading: 'Heading',
    headingHint: '"## " at the start of a line makes it a heading'
  },
  gutter: {
    task: 'Task',
    remove: 'remove',
    newTag: 'New tag…',
    tagName: 'tag name',
    tagRule: 'Letters, digits, “_” or “-”, starting with a letter',
    next: 'Next #{{tag}}',
    password: 'Insert password'
  },
  outline: {
    title: 'Contents',
    placeholder: 'Heading',
    empty: 'This project has no headings: lines that start with “# ”'
  },
  quickSwitch: {
    title: 'Go to project',
    placeholder: 'Project name'
  },
  results: {
    overdue: '{{count}}d overdue',
    today: 'today',
    tomorrow: 'tomorrow',
    filter: 'Filter',
    done: 'Done',
    where: '{{project}}, line {{line}}',
    more: ', {{n}} more below'
  },
  trashOriginals: {
    question: 'Files imported: {{n}}. Move the originals to the trash?',
    hint: 'You can get them back from the trash.',
    move: 'Move to trash',
    keep: 'Keep files'
  },
  export: {
    title: 'Export “{{name}}”',
    backupTitle: 'Backup of all projects',
    format: 'Format',
    markdown: 'Markdown (.md): opens anywhere, unprotected',
    encrypted: 'Encrypted file (.zrbx): opens only in Zarubka, with the password',
    exclude: 'Leave out blocks tagged',
    backupHint:
      'An encrypted file with every project, nothing left out. It opens in Zarubka via “Import”.',
    password: 'File password',
    save: 'Save file…',
    saving: 'Saving…'
  },
  import: {
    title: 'Import',
    damaged: 'The file is damaged or is not a Zarubka export',
    textFiles: 'md/txt files…',
    passwordCsv: 'Password manager CSV…',
    folder: 'Folder of notes…',
    encrypted: 'Encrypted file (.zrbx)…',
    password: 'Password of this file',
    submit: 'Import',
    opening: 'Opening…',
    hint: 'Projects are added to the ones you have. If a name is taken, “(import)” is added.',
    suffix: 'import'
  },
  image: {
    close: 'Close image'
  },
  overview: {
    title: 'Overview',
    hide: 'Collapse overview',
    show: 'Show overview',
    empty: 'The outline, tasks, secrets and links of this project will show up here.',
    outline: 'Outline',
    progress: '{{done}} of {{total}}',
    tasks: 'Tasks',
    overdueCount: 'overdue: {{n}}',
    overdueBy: 'overdue by {{n}} d',
    today: 'today',
    inDays: 'in {{n}} d',
    doneCount: 'Done: {{n}}',
    secrets: 'Secrets',
    untitled: 'Untitled',
    expires: 'expires {{date}}',
    expired: 'expired {{date}}',
    until: 'until {{date}}',
    links: 'Links',
    linksOut: 'Links to',
    linksIn: 'Mentioned in',
    line: 'l. {{n}}',
    overdueTasks: 'Overdue tasks',
    expiringSecrets: 'Expiring secrets'
  },
  history: {
    title: 'Version history: {{name}}',
    empty:
      'No history yet: Zarubka keeps the previous text of a project when it changes, at most once every 15 minutes. Versions are kept for 30 days.',
    legend: 'Highlighted lines are gone or changed since.',
    restore: 'Restore this version'
  },
  qr: {
    close: 'Close QR code'
  },
  editor: {
    copyValue: 'Copy value',
    copyCode: 'Copy code',
    showQr: 'Show QR code',
    totpSeconds: '{{n}}s',
    toggleTask: 'Mark done / not done',
    imageMissing: 'Image not found',
    openLink: '{{keys}}+click to open',
    noSuchProject: 'No such project',
    search: {
      Find: 'Find',
      Replace: 'Replace',
      next: 'next',
      previous: 'previous',
      all: 'all',
      'match case': 'match case',
      regexp: 'regexp',
      'by word': 'by word',
      replace: 'replace',
      'replace all': 'replace all',
      close: 'close',
      'current match': 'current match',
      'on line': 'on line',
      'Go to line': 'Go to line',
      go: 'go',
      'replaced match on line $': 'replaced match on line $',
      'replaced $ matches': 'replaced $ matches',
      'Control character': 'Control character',
      'Selection deleted': 'Selection deleted'
    }
  },
  main: {
    menu: {
      about: 'About Zarubka',
      services: 'Services',
      hide: 'Hide Zarubka',
      hideOthers: 'Hide Others',
      showAll: 'Show All',
      quit: 'Quit Zarubka',
      edit: 'Edit',
      undo: 'Undo',
      redo: 'Redo',
      cut: 'Cut',
      copy: 'Copy',
      paste: 'Paste',
      selectAll: 'Select All',
      window: 'Window',
      minimize: 'Minimize',
      zoom: 'Zoom',
      front: 'Bring All to Front',
      close: 'Close Window'
    },
    tray: {
      unlock: 'Unlock…',
      capture: 'Quick capture…',
      show: 'Show window',
      lock: 'Lock',
      quit: 'Quit'
    },
    reminders: {
      today: 'Tasks for today: {{n}}',
      overdue: 'Overdue: {{n}}',
      expiring: 'Secrets expiring: {{n}}'
    },
    dialog: {
      saveRecoveryKey: 'Save recovery key',
      recoveryKeyFile: 'Zarubka: recovery key',
      importNotes: 'Import notes',
      textNotes: 'Text notes',
      importPasswords: 'Import passwords from CSV',
      importFolder: 'Import a folder of notes',
      importEncrypted: 'Import encrypted file',
      exportMarkdown: 'Export to Markdown',
      exportEncrypted: 'Export to encrypted file',
      backupFolder: 'Auto-backup folder'
    },
    error: {
      tooManyFiles: 'Up to {{max}} files at a time',
      fileTooBig: '{{name}}: the file is larger than {{mb}} MB',
      filesTooBig: 'Together the files are larger than {{mb}} MB',
      notPasswordCsv:
        'This does not look like a password manager export: the file has no login or password columns'
    },
    touchId: {
      // macOS shows it as “Zarubka is trying to open your notes”
      reason: 'open your notes',
      sealFailed: 'Touch ID: the Secure Enclave key was not created',
      helloFailed: 'Windows Hello: the key was not created'
    }
  }
}
