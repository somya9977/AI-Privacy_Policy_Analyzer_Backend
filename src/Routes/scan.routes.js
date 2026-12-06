const express = require("express")
const mongoose = require("mongoose")
const rateLimit = require("express-rate-limit")
const { userAuth } = require("../middleware/auth.middleware")
const { scan: Scan } = require("../models/scan.model")
const { assertSafeUrl } = require("../utils/urlSafety")
const { runScan } = require("../services/scan.service")

const router = express.Router()

// har scan me AI call lagti hai, isliye user ke hisaab se limit
const scanLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    keyGenerator: (req) => req.user._id.toString(),
    message: { success: false, message: "Scan limit reached. Please try again later." },
})

// 1. Scan shuru karo
router.post("/url", userAuth, scanLimiter, async (req, res) => {
    try {
        const url = await assertSafeUrl(req.body.url) // galat/unsafe ho to yahin 400

        const newScan = await Scan.create({
            userId: req.user._id,
            websiteUrl: url.href,
            status: "processing",
        })

        // await nahi kar rahe, kaam background me chalega
        runScan(newScan._id, url.href).catch(console.error)

        res.status(202).json({
            success: true,
            message: "Scan started",
            data: { scanId: newScan._id, status: newScan.status },
        })
    } catch (error) {
        res.status(400).json({ success: false, message: error.message })
    }
})

// 2. Mere saare scans (history)
router.get("/", userAuth, async (req, res) => {
    try {
        const scans = await Scan.find({ userId: req.user._id })
            .select("websiteUrl policyUrl status riskScore riskLevel errorMessage createdAt")
            .sort({ createdAt: -1 })
            .limit(50)

        res.status(200).json({ success: true, data: scans })
    } catch (error) {
        res.status(500).json({ success: false, message: "Server error" })
    }
})

// 3. Ek scan ki detail (sirf apna)
router.get("/:scanId", userAuth, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.scanId)) {
            return res.status(400).json({ success: false, message: "Invalid scan id" })
        }

        const found = await Scan.findOne({ _id: req.params.scanId, userId: req.user._id })
        if (!found) {
            return res.status(404).json({ success: false, message: "Scan not found" })
        }

        res.status(200).json({ success: true, data: found })
    } catch (error) {
        res.status(500).json({ success: false, message: "Server error" })
    }
})

module.exports = { scanRouter: router }