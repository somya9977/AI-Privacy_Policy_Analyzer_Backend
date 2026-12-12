require("dotenv").config()
const mongoose = require("mongoose")
const { scan: Scan } = require("./src/models/scan.model")
const { analyzePolicy } = require("./src/services/aiAnalysis.service")
const { calculateRiskScore } = require("./src/services/riskScoring.service")

const RUNS = 5

async function main() {
    await mongoose.connect(process.env.MONGODB_URL)

    const saved = await Scan.findOne({ websiteUrl: /github/i, status: "completed" })
        .select("+policyText")
        .sort({ createdAt: -1 })

    if (!saved?.policyText) throw new Error("No saved GitHub policy text found")
    console.log("Policy text:", saved.policyText.length, "chars\n")

    const scores = []
    for (let i = 1; i <= RUNS; i++) {
        const a = await analyzePolicy(saved.policyText)
        const r = calculateRiskScore(a)
        scores.push(r.riskScore)

        console.log(
            `Run ${i}: score ${r.riskScore} ${r.riskLevel}`,
            "| sensitive:", a.dataCollected.filter((d) => d.sensitive).map((d) => d.dataType),
            "| parties:", a.thirdPartySharing.length,
            "| concerns:", a.concerns.map((c) => c.severity).join(",") || "none",
            "| sells:", a.signals.sellsPersonalData,
            "| optOut:", a.signals.optOutAvailable
        )
    }

    console.log(`\nMin ${Math.min(...scores)} | Max ${Math.max(...scores)} | Spread ${Math.max(...scores) - Math.min(...scores)}`)
    await mongoose.disconnect()
}

main().catch((e) => {
    console.error(e.message)
    process.exit(1)
})