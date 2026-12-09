import { pages } from '../../generated/markdown.ts'
import { llmsFull, text } from '../../lib/llms.ts'

/** Every docs page as one Markdown file, prerendered to /llms-full.txt by the static adapter. */
export const GET = () => text(llmsFull(pages))
