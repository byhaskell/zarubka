/** Ref callback that focuses an element once it mounts; module-level so React never re-runs it. */
export const focusOnMount = (el: HTMLElement | null): void => el?.focus()
