import { FYRQO_VERSION } from '../generated/version.ts'

/** A release as the site writes it, everywhere: `v0.10.0`. A docs minor is `v0.10`. */
export const versionLabel = (version: string = FYRQO_VERSION): string => `v${version}`

/** The release this site is built with, as the site writes it. */
export const RELEASE = versionLabel()
