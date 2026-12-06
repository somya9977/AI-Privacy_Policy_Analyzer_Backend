const axios = require("axios")
const { assertSafeUrl } = require("./urlSafety")

const MAX_REDIRECTS = 5

async function safeFetch(
    inputUrl,
    {
        maxBytes = 3 * 1024 * 1024, // 3MB se bada response nahi
        timeout = 10000,
        accept = ["text/html", "application/xhtml+xml"],
    } = {}
) {
    let current = inputUrl

    for (let i = 0; i <= MAX_REDIRECTS; i++) {
        // har hop par (pehli request + har redirect) safety check dobara
        const url = await assertSafeUrl(current)

        const res = await axios.get(url.href, {
            maxRedirects: 0, // redirect hum khud follow karenge
            timeout,
            signal: AbortSignal.timeout(timeout), // total time limit
            maxContentLength: maxBytes,
            responseType: "text",
            proxy: false,
            validateStatus: (s) => s >= 200 && s < 400,
            headers: {
                "User-Agent": "PrivyScanBot/1.0 (privacy policy analyzer)",
                Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.5",
            },
        })

        if (res.status >= 300) {
            const location = res.headers.location
            if (!location) throw new Error("Redirect without location")
            current = new URL(location, url).href
            continue
        }

        const contentType = String(res.headers["content-type"] || "").toLowerCase()
        if (!accept.some((t) => contentType.includes(t))) {
            throw new Error(`Unsupported content type: ${contentType || "unknown"}`)
        }

        return { finalUrl: url.href, data: res.data, contentType }
    }

    throw new Error("Too many redirects")
}

module.exports = { safeFetch }