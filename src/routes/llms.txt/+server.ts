import { pages, sections } from '../../generated/markdown.ts'
import { llmsIndex, text } from '../../lib/llms.ts'

/** The docs index for AI assistants (llmstxt.org), prerendered to /llms.txt by the static adapter. */
export const GET = () => text(llmsIndex(pages, sections))
