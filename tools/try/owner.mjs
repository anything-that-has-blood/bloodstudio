// Goes into a studio with a login as whoever runs it, without a page.
export const PASSWORD = 'a boat with sails'
export const EMAIL = 'ada@yard.test'

/** Fills in what the first account needs, in the page of the link from the log. */
export const makeFirst = async (page) => {
  await page.getByRole('heading', { name: 'Make the first account' }).waitFor()
  await page.getByLabel('Email').fill(EMAIL)
  await page.getByLabel('Your name').fill('Ada')
  await page.getByLabel('Choose a password').fill(PASSWORD)
}

/** Gives the headers of every request that changes something, and the cookies for a browser. `near` is where to ask. */
export const signIn = async ({ near, said }) => {
  const link = said().match(/\/welcome\/(\S+)/)?.[1]
  const enter = (path, body) => fetch(`${near}/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  let answer = link ? await enter(`welcome/${link}`, { email: EMAIL, name: 'Ada', password: PASSWORD }) : undefined
  // The link works once, and the log keeps it.
  if (!answer?.ok) answer = await enter('login', { email: EMAIL, password: PASSWORD })
  if (!answer.ok) throw new Error(`nobody gets in: ${answer.status} ${await answer.text()}`)
  const all = answer.headers.getSetCookie().map((one) => one.split(';')[0])
  const cookie = all.join('; ')
  const { csrf } = await (await fetch(`${near}/api/me`, { headers: { cookie } })).json()
  const { hostname } = new URL(near)
  return {
    headers: { cookie, 'x-csrf-token': csrf },
    cookies: all.map((one) => ({ name: one.slice(0, one.indexOf('=')), value: one.slice(one.indexOf('=') + 1), url: `https://${hostname}` })),
  }
}
