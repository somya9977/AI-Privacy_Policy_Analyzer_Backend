const CONCERN_WEIGHT = { Critical: 12, High: 6, Medium: 3, Low: 1 }

function calculateRiskScore(analysis) {
    const breakdown = []
    const add = (factor, points, reason) => {
        if (points > 0) breakdown.push({ factor, points, reason })
    }

    const signals = analysis.signals || {}

    // 1. Sensitive data (fixed types, AI ki raay nahi)
    const sensitiveTypes = [
        ...new Set(analysis.dataCollected.filter((d) => d.sensitive).map((d) => d.dataType)),
    ]
    add(
        "Sensitive data collected",
        Math.min(24, sensitiveTypes.length * 8),
        `Sensitive types mentioned: ${sensitiveTypes.join(", ")}`
    )

    // 2. Data bechna
    if (signals.sellsPersonalData === "Yes") {
        add("Sells personal data", 15, "The policy says personal data is sold")
    }

    // 3. Third parties (smooth, bina cliff ke)
    const n = analysis.thirdPartySharing.length
    add("Third-party sharing", Math.min(16, Math.round(n * 2.5)), `Data is shared with ${n} group(s) of third parties`)

    // 4. Advertising / analytics
    const tracking = analysis.advertisingAnalytics.disclosed
    if (tracking) {
        add("Advertising or analytics tracking", 8, "Policy discloses advertising or analytics tracking")
    }

    // 5. Opt-out (sirf tab jab bechna ya tracking ho)
    if (signals.sellsPersonalData === "Yes" || tracking) {
        if (signals.optOutAvailable === "No") {
            add("No opt-out", 6, "The policy says you cannot opt out of sharing or ad tracking")
        } else if (signals.optOutAvailable === "Unclear") {
            add("Opt-out unclear", 3, "The policy is unclear about opting out of sharing or ad tracking")
        }
    }

    // 6. AI ke concerns, halke weights aur cap ke saath
    const concernPoints = Math.min(
        20,
        analysis.concerns.reduce((sum, c) => sum + (CONCERN_WEIGHT[c.severity] || 0), 0)
    )
    add("Concerns found in the policy", concernPoints, `${analysis.concerns.length} concern(s), weighted by severity`)

    // 7. Transparency gaps (violation nahi)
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