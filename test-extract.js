require("dotenv").config()
const { discoverPolicy } = require("./src/services/policyDiscovery.service")
const { extractPolicyText } = require("./src/services/policyExtractor.service")
const { analyzePolicy } = require("./src/services/aiAnalysis.service")

async function main() {
    const found = await discoverPolicy("https://www.mozilla.org")
    const extracted = extractPolicyText(found.html)
    console.log("Policy:", found.policyUrl, "|", extracted.wordCount, "words")

    console.time("AI time")
    const analysis = await analyzePolicy(extracted.text)
    console.timeEnd("AI time")

    console.log("\nSUMMARY:", analysis.summary)
    console.log("\nData categories:", analysis.dataCollected.map((d) => d.category))
    console.log("Third parties  :", analysis.thirdPartySharing.map((t) => t.recipient))
    console.log("Retention disclosed:", analysis.retention.disclosed)
    console.log("Deletion available :", analysis.userRights.deletionAvailable)
    console.log("\nCONCERNS:")
    analysis.concerns.forEach((c) =>
        console.log(`- [${c.severity}] ${c.title} (quote verified: ${c.evidenceVerified})`)
    )
    console.log("\nUnclear/missing:", analysis.unclearOrMissing)

    const all = [...analysis.dataCollected, ...analysis.thirdPartySharing, ...analysis.concerns]
    const ok = all.filter((x) => x.evidenceVerified).length
    console.log(`\nEvidence verified: ${ok}/${all.length}`)
}

main().catch((e) => console.error("ERROR:", e.message))