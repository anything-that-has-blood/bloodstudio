/** What the studio is called here. The server puts the setting NAME into the page. */
export const NAME = document.querySelector<HTMLMetaElement>('meta[name="application-name"]')?.content ?? ''

/** What one types to start it. Another name of the studio does not change the program. */
export const PROGRAM = 'bloodstudio'

export const SOURCE = 'https://github.com/anything-that-has-blood/bloodstudio'
