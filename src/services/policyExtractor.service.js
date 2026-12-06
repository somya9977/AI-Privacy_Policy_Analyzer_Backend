const cheerio = require("cheerio")

const MAX_CHARS = 150000
const MIN_CHARS = 1500

// ye tags hamesha hatao
const NOISE_TAGS = [
    "script", "style", "noscript", "template", "svg", "iframe", "canvas",
    "nav", "header", "footer", "aside", "form", "button", "select", "dialog",
    "[role='navigation']", "[role='banner']", "[role='contentinfo']", "[aria-hidden='true']",
].join(",")

// ye class-name wale sirf tab hatao jab chhote hon (wrapper na ud jaye)
const NOISE_CLASSES = [
    "[class*='cookie']", "[id*='cookie']", "[class*='consent']", "[id*='consent']",
    "[class*='breadcrumb']", "[class*='sidebar']", "[class*='newsletter']",
].join(",")

const BLOCKS = "h1,h2,h3,h4,h5,h6,p,li,td,th,blockquote,pre,dt,dd"

function clean(str) {
    return str.replace(/\s+/g, " ").trim()
}

function pickContainer($) {
    const selectors = ["main", "article", "[role='main']", "#content", "#main", ".content", ".main-content"]
    for (const sel of selectors) {
        const el = $(sel).first()
        if (el.length && clean(el.text()).length >= MIN_CHARS) return el
    }
    return $("body")
}

function collectLines($, container, selector) {
    const lines = []
    container.find(selector).each((_, el) => {
        const node = $(el)
        // nested block ho to sirf sabse andar wala lo
        if (node.find(selector).length > 0) return

        const text = clean(node.text())
        if (!text) return

        const tag = el.tagName.toLowerCase()
        if (/^h[1-6]$/.test(tag)) lines.push(`\n## ${text}`)
        else if (tag === "li") lines.push(`- ${text}`)
        else lines.push(text)
    })
    return lines.filter((line, i) => line !== lines[i - 1])
}

function extractPolicyText(html) {
    if (typeof html !== "string" || !html.trim()) {
        throw new Error("Empty page content")
    }

    const $ = cheerio.load(html)
    const title = clean($("title").first().text() || $("h1").first().text() || "")

    $(NOISE_TAGS).remove()
    $(NOISE_CLASSES).each((_, el) => {
        const node = $(el)
        if (node.is("html, body, main, article")) return
        if (clean(node.text()).length < 1500) node.remove()
    })

    const container = pickContainer($)

    let lines = collectLines($, container, BLOCKS)
    let text = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()

    // fallback: kuch sites text <div> me rakhti hain, <p> me nahi
    if (text.length < MIN_CHARS) {
        lines = collectLines($, container, BLOCKS + ",div")
        text = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()
    }

    if (text.length < MIN_CHARS) {
        throw new Error(
            "Could not extract enough text. The page may load its content with JavaScript."
        )
    }

    let truncated = false
    if (text.length > MAX_CHARS) {
        text = text.slice(0, MAX_CHARS)
        truncated = true
    }

    return {
        title,
        text,
        charCount: text.length,
        wordCount: text.split(/\s+/).length,
        truncated,
    }
}

module.exports = { extractPolicyText }