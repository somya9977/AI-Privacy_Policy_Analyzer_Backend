const cheerio = require("cheerio")
const { safeFetch } = require("../utils/safeFetch")
const { assertSafeUrl } = require("../utils/urlSafety")

const COMMON_PATHS = [
    "/privacy-policy",
    "/privacy",
    "/privacy-notice",
    "/privacy-statement",
    "/legal/privacy",
    "/legal/privacy-policy",
    "/policies/privacy",
    "/privacypolicy",
    "/privacy.html",
]

// link ko score do: jitna zyada "privacy policy" jaisa, utna upar
function scoreLink(text, href, inFooter, sameHost) {
    const t = text.toLowerCase().replace(/\s+/g, " ").trim()
    const h = href.toLowerCase()
    let score = 0

    if (/privacy\s*(policy|notice|statement)/.test(t)) score += 10
    else if (/privacy/.test(t)) score += 6

    if (/privacy[-_]?(policy|notice|statement)/.test(h)) score += 8
    else if (/privacy/.test(h)) score += 4

    // cookie / choices wale links alag pages hote hain, main policy nahi
    if (/cookie|your privacy choices|do not sell|opt[-_ ]?out/.test(t + " " + h)) score -= 5

    if (score > 0 && inFooter) score += 3
    if (score > 0 && sameHost) score += 2

    return score
}

function extractCandidates(html, baseUrl) {
    const $ = cheerio.load(html)
    const base = new URL(baseUrl)
    const found = new Map()

    $("a[href]").each((_, el) => {
        const href = ($(el).attr("href") || "").trim()
        if (!href || /^(#|mailto:|tel:|javascript:)/i.test(href)) return

        let url
        try {
            url = new URL(href, base)
        } catch {
            return
        }
        if (!/^https?:$/.test(url.protocol)) return

        const text = $(el).text() || $(el).attr("aria-label") || $(el).attr("title") || ""
        const inFooter = $(el).closest("footer, [class*='footer'], [id*='footer']").length > 0
        const score = scoreLink(text, url.href, inFooter, url.hostname === base.hostname)
        if (score <= 0) return

        url.hash = ""
        const key = url.href
        if (!found.has(key) || found.get(key) < score) found.set(key, score)
    })

    return [...found.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([url]) => url)
}

// page sach me privacy policy hai ya sirf naam match hua?
function looksLikePolicy(html) {
    const $ = cheerio.load(html)
    $("script, style, noscript").remove()

    const text = $("body").text().replace(/\s+/g, " ").toLowerCase()
    if (text.length < 1500) return false

    const title = ($("title").text() + " " + $("h1").first().text()).toLowerCase()
    const mentionsPrivacy = title.includes("privacy") || text.slice(0, 3000).includes("privacy")
    const hasPolicyWords = /personal (information|data)|information we collect|data we collect/.test(text)

    return mentionsPrivacy && hasPolicyWords
}

async function tryUrl(url, tried) {
    if (tried.has(url)) return null
    tried.add(url)
    try {
        const page = await safeFetch(url)
        if (looksLikePolicy(page.data)) {
            return { policyUrl: page.finalUrl, html: page.data }
        }
    } catch {
        // is URL se nahi mila, agle candidate par jao
    }
    return null
}

async function fromSitemap(origin) {
    try {
        const res = await safeFetch(`${origin}/sitemap.xml`, {
            maxBytes: 2 * 1024 * 1024,
            accept: ["xml", "text/plain"],
        })
        const locs = [...res.data.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1])
        return locs.filter((l) => /privacy/i.test(l)).slice(0, 3)
    } catch {
        return []
    }
}

async function discoverPolicy(websiteUrl) {
    const start = await assertSafeUrl(websiteUrl) // unsafe ho to yahin error

    let home = null
    try {
        home = await safeFetch(start.href)
    } catch {
        // homepage na khule to bhi common paths try karenge
    }

    const origin = home ? new URL(home.finalUrl).origin : start.origin
    const tried = new Set()

    // 1. homepage / footer links
    if (home) {
        for (const url of extractCandidates(home.data, home.finalUrl)) {
            const hit = await tryUrl(url, tried)
            if (hit) return { ...hit, method: "homepage-links" }
        }
    }

    // 2. sitemap
    for (const url of await fromSitemap(origin)) {
        const hit = await tryUrl(url, tried)
        if (hit) return { ...hit, method: "sitemap" }
    }

    // 3. common paths
    for (const path of COMMON_PATHS) {
        const hit = await tryUrl(origin + path, tried)
        if (hit) return { ...hit, method: "common-path" }
    }

    return null // nahi mili
}

module.exports = { discoverPolicy }