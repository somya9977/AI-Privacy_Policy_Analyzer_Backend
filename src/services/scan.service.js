const crypto = require("crypto")
const { scan: Scan } = require("../models/scan.model")
const { discoverPolicy } = require("./policyDiscovery.service")
const { extractPolicyText } = require("./policyExtractor.service")
const { analyzePolicy } = require("./aiAnalysis.service")
const { calculateRiskScore } = require("./riskScoring.service")

// prompt ya scoring rules badlo to isko badha dena, purane cached results use nahi honge
const ANALYSIS_VERSION = 3

async function runScan(scanId, websiteUrl) {
    try {
        const found = await discoverPolicy(websiteUrl)
        if (!found) {
            throw new Error(
                "Could not find a privacy policy on this website. Try uploading the policy PDF instead."
            )
        }

        const extracted = extractPolicyText(found.html)
        const policyHash = crypto.createHash("sha256").update(extracted.text).digest("hex")

        await Scan.findByIdAndUpdate(scanId, {
            policyUrl: found.policyUrl,
            policyText: extracted.text,
            policyHash,
        })

        // yahi policy text pehle analyze ho chuka hai? to wahi result reuse karo
        const cached = await Scan.findOne({
            _id: { $ne: scanId },
            policyHash,
            analysisVersion: ANALYSIS_VERSION,
            status: "completed",
        })
            .sort({ createdAt: -1 })
            .select("analysis riskScore riskLevel")

        if (cached) {
            await Scan.findByIdAndUpdate(scanId, {
                analysis: cached.analysis,
                riskScore: cached.riskScore,
                riskLevel: cached.riskLevel,
                analysisVersion: ANALYSIS_VERSION,
                status: "completed",
            })
            return
        }

        const analysis = await analyzePolicy(extracted.text)
        const { riskScore, riskLevel, riskBreakdown } = calculateRiskScore(analysis)

        await Scan.findByIdAndUpdate(scanId, {
            analysis: { ...analysis, riskBreakdown },
            riskScore,
            riskLevel,
            analysisVersion: ANALYSIS_VERSION,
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