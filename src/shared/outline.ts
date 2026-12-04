// up to three spaces before the hashes: four make it an indented code block
const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/
const FENCE = /^ {0,3}(```|~~~)/

export type Heading = { line: number; level: number; text: string }

/** Markdown headings of a project text; `#tag` and comments in fenced code are not headings. */
export function headings(content: string): Heading[] {
  const found: Heading[] = []
  let fence: string | null = null
  content.split('\n').forEach((text, line) => {
    const marker = FENCE.exec(text)?.[1]
    if (marker && (fence === null || fence === marker)) fence = fence ? null : marker
    else if (!fence) {
      const match = HEADING.exec(text)
      if (match?.[2]) found.push({ line, level: match[1].length, text: match[2] })
    }
  })
  return found
}
