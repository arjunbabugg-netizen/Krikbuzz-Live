
const express = require("express");
const router = express.Router();

const { authenticateToken, authorizeRole } =
    require("../middleware/authMiddleware");

const { addBall } = require("../services/ballService");

// Admin-only ball simulation
router.post(
    "/:id/simulate",
    authenticateToken,
    authorizeRole("admin"),
    async (req, res) => {
        try {
            const {
                inningsId,
                overNumber,
                deliveryNumber,
                batsman,
                bowler,
                runsBatsman,
                extras = 0,
                extraType = null,
                isLegal = true,
                wicket = false,
                wicketType = null,
                dismissedPlayer = null
            } = req.body;

            const requiredValues = [
                inningsId,
                overNumber,
                deliveryNumber,
                batsman,
                bowler,
                runsBatsman
            ];

            if (
                requiredValues.some(value =>
                    value === undefined || value === null || value === ""
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Missing required ball details"
                });
            }

            if (
                !Number.isInteger(inningsId) || inningsId <= 0 ||
                !Number.isInteger(overNumber) || overNumber < 0 ||
                !Number.isInteger(deliveryNumber) || deliveryNumber <= 0 ||
                !Number.isInteger(runsBatsman) || runsBatsman < 0 ||
                !Number.isInteger(extras) || extras < 0 ||
                typeof isLegal !== "boolean" ||
                typeof wicket !== "boolean"
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid ball details"
                });
            }

            const totalRuns = runsBatsman + extras;

            const savedBall = await addBall({
                matchId: req.params.id,
                inningsId,
                overNumber,
                deliveryNumber,
                batsman,
                bowler,
                runsBatsman,
                extras,
                totalRuns,
                extraType,
                isLegal,
                wicket,
                wicketType,
                dismissedPlayer
            });

            res.status(201).json({
                success: true,
                message: "Ball saved and broadcast successfully",
                ball: savedBall
            });

        } catch (error) {
            console.error("Simulation error:", error.message);

            res.status(500).json({
                success: false,
                message: "Unable to simulate ball"
            });
        }
    }
);

module.exports = router;
