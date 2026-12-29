/** The marks between which Cloudflare leaves e-mail addresses as they are. */
export const EMAIL_OFF = 'email_off'
export const EMAIL_ON = '/email_off'
/** What Cloudflare takes for an address. It writes `[email protected]` there, and a script puts it back late. */
export const ADDRESS = /[\w.+-]+@[\w-]+\.\w+/

/** HTML with e-mail addresses in its code samples, which readers get as it is written. */
export const asWritten = (html: string): string =>
  ADDRESS.test(html) ? `<!--${EMAIL_OFF}-->${html}<!--${EMAIL_ON}-->` : html
