const dns = require("dns").promises
const net = require("net")
const ipaddr = require("ipaddr.js")

// sirf public internet wale IP allowed
function isPublicIp(ip) {
    let addr = ipaddr.parse(ip)
    if (addr.kind() === "ipv6" && addr.isIPv4MappedAddress()) {
        addr = addr.toIPv4Address()
    }
    return addr.range() === "unicast"
}

async function assertSafeUrl(input) {
    if (typeof input !== "string" || !input.trim() || input.length > 2048) {
        throw new Error("Please enter a valid URL")
    }

    let raw = input.trim()
    // user "example.com" bhi likh sakta hai
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw)) {
        raw = "https://" + raw
    }

    let url
    try {
        url = new URL(raw)
    } catch {
        throw new Error("Please enter a valid URL")
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error("Only http and https URLs are allowed")
    }

    if (url.username || url.password) {
        throw new Error("URLs with credentials are not allowed")
    }

    if (url.port && url.port !== "80" && url.port !== "443") {
        throw new Error("Only standard web ports (80, 443) are allowed")
    }

    // [::1] jaise IPv6 literals me brackets hote hain
    const hostname = url.hostname.replace(/^\[|\]$/g, "")

    if (hostname.endsWith(".local") || hostname.endsWith(".internal")) {
        throw new Error("This URL is not allowed")
    }

    if (net.isIP(hostname)) {
        if (!isPublicIp(hostname)) throw new Error("This URL is not allowed")
        return url
    }

    let addresses
    try {
        addresses = await dns.lookup(hostname, { all: true })
    } catch {
        throw new Error("Could not resolve this website")
    }

    // ek bhi address private ho to block
    if (!addresses.length || !addresses.every((a) => isPublicIp(a.address))) {
        throw new Error("This URL is not allowed")
    }

    return url
}

module.exports = { assertSafeUrl, isPublicIp }