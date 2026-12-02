export const MIN_PASSWORD = 8

export function passwordProblem(password: string, repeat: string): string | null {
  if (password.length < MIN_PASSWORD)
    return `Пароль має містити щонайменше ${MIN_PASSWORD} символів`
  if (password !== repeat) return 'Паролі не збігаються'
  return null
}
