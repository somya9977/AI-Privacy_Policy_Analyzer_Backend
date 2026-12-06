const { scan: Scan } = require("../models/scan.model")
const { discoverPolicy } = require("./policyDiscovery.service")
const { extractPolicyText } = require("./policyExtractor.service")
const { analyzePolicy } = require("./aiAnalysis.service")
const { calculateRiskScore } = require("./riskScoring.service")

async function runScan(scanId, websiteUrl) {
    try {
        const found = await discoverPolicy(websiteUrl)
        if (!found) {
            throw new Error(
                "Could not find a privacy policy on this website. Try uploading the policy PDF instead."
            )
        }

        const extracted = extractPolicyText(found.html)
        await Scan.findByIdAndUpdate(scanId, {
            policyUrl: found.policyUrl,
            policyText: extracted.text,
        })

        const analysis = await analyzePolicy(extracted.text)
        const { riskScore, riskLevel, riskBreakdown } = calculateRiskScore(analysis)

        await Scan.findByIdAndUpdate(scanId, {
            analysis: { ...analysis, riskBreakdown },
            riskScore,
            riskLevel,
            status: "completed",
        })
    } catch (err) {
        await Scan.findByIdAndUpdate(scanId, {
            status: "failed",
            errorMessage: err.message,
        }).catch(console.error)
    }
}

module.exports = { runScan }