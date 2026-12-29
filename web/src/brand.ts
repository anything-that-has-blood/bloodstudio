/** What the studio is called here. The server puts the setting NAME into the page. */
export const NAME = document.querySelector<HTMLMetaElement>('meta[name="application-name"]')?.content ?? ''

export const SOURCE = 'https://github.com/anything-that-has-blood/bloodstudio'
