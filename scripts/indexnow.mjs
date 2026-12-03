// Tell IndexNow search engines (Bing, Yandex, Seznam, Naver, ...) that the site's pages
// changed, so they recrawl now instead of on their own schedule. Google does not take part in
// IndexNow; it reads the sitemap submitted in Search Console.
//
// Reads the live sitemap, so it submits exactly what production serves. Run after a production
// deploy (.github/workflows/indexnow.yml). No dependencies: plain Node 20.
//
// The key is public by design: IndexNow proves ownership by fetching
// https://<host>/<key>.txt and comparing its contents with the submitted key.

const SITE = 'https://soumyapanda.dev'
const KEY = 'ebb5148f0c80de071ed021fc9e182a16'
const KEY_LOCATION = `${SITE}/${KEY}.txt`

async function text(url) {
  const response = await fetch(url, { headers: { 'user-agent': 'soumyapanda.dev IndexNow submitter' } })
  if (!response.ok) throw new Error(`${url} returned ${response.status}`)
  return response.text()
}

const served = (await text(KEY_LOCATION)).trim()
if (served !== KEY) throw new Error(`${KEY_LOCATION} does not serve the key; not submitting`)

const sitemap = await text(`${SITE}/sitemap.xml`)
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim())
if (urlList.length === 0) throw new Error('The sitemap lists no URLs')

const response = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: KEY_LOCATION, urlList }),
})

// 200 and 202 both mean accepted (202: key validation still pending on the engine's side).
if (response.status !== 200 && response.status !== 202) {
  throw new Error(`IndexNow rejected the submission: ${response.status} ${await response.text()}`)
}
console.log(`IndexNow accepted ${urlList.length} URLs (HTTP ${response.status})`)
