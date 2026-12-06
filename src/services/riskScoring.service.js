function calculateRiskScore(analysis) {
    const breakdown = []
    const add = (factor, points, reason) => {
        if (points > 0) breakdown.push({ factor, points, reason })
    }

    // 1. Sensitive data
    const sensitive = analysis.dataCollected.filter((d) => d.sensitive)
    add(
        "Sensitive data collected",
        Math.min(20, sensitive.length * 10),
        `Policy mentions sensitive data: ${sensitive.map((d) => d.category).join(", ")}`
    )

    // 2. Third-party sharing
    const n = analysis.thirdPartySharing.length
    add(
        "Third-party sharing",
        n === 0 ? 0 : n <= 3 ? 8 : n <= 8 ? 14 : 20,
        `Data is shared with ${n} type(s) of third parties`
    )

    // 3. Advertising / analytics
    if (analysis.advertisingAnalytics.disclosed) {
        add("Advertising or analytics tracking", 8, "Policy discloses advertising or analytics tracking")
    }

    // 4. AI ke concerns (severity ke hisaab se, cap ke saath)
    const count = (sev) => analysis.concerns.filter((c) => c.severity === sev).length
    add("High severity concerns", Math.min(36, count("High") * 12), `${count("High")} high severity concern(s)`)
    add("Medium severity concerns", Math.min(18, count("Medium") * 6), `${count("Medium")} medium severity concern(s)`)
    add("Low severity concerns", Math.min(6, count("Low") * 2), `${count("Low")} low severity concern(s)`)

    // 5. Transparency gaps (violation nahi, bas clarity kam hai)
    if (!analysis.retention.disclosed) {
        add(
            "Retention not clearly stated",
            8,
            "The policy does not clearly say how long data is kept (a transparency gap, not proof of a violation)"
        )
    }

    const deletion = analysis.userRights.deletionAvailable
    if (deletion === "No") add("No data deletion option", 10, "Policy does not offer data deletion")
    else if (deletion === "Unclear") {
        add("Deletion rights unclear", 5, "Policy is unclear about whether you can delete your data")
    }

    if (!analysis.userRights.rights || analysis.userRights.rights.length === 0) {
        add("No user rights listed", 5, "No user privacy rights or choices were identified")
    }

    const riskScore = Math.min(100, breakdown.reduce((sum, b) => sum + b.points, 0))
    const riskLevel = riskScore < 30 ? "Low" : riskScore < 60 ? "Medium" : "High"

    return { riskScore, riskLevel, riskBreakdown: breakdown }
}

module.exports = { calculateRiskScore }