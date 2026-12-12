const mongoose = require("mongoose")

const scanSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true,
            index: true,
        },
        websiteUrl: {
            type: String,
            required: true,
            trim: true,
        },
        policyUrl: {
            type: String,
            trim: true,
        },
        status: {
            type: String,
            enum: ["processing", "completed", "failed"],
            default: "processing",
        },
        // lamba text hai, list queries me nahi chahiye, isliye select:false
        policyText: {
            type: String,
            select: false,
        },
        analysis: {
            type: mongoose.Schema.Types.Mixed,
        },
        riskScore: {
            type: Number,
            min: 0,
            max: 100,
        },
        riskLevel: {
            type: String,
            enum: ["Low", "Medium", "High"],
        },
        errorMessage: {
            type: String,
        },
         policyHash: {
            type: String,
            index: true,
        },
        analysisVersion: {
            type: Number,
        },
    },
    { timestamps: true }
)

const scan = mongoose.model("scan", scanSchema)
module.exports = { scan }