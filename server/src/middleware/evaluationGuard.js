function evaluationGuard(req, res, next) {
    const enabled =
        process.env.ENABLE_EVAL === "true";

    if (!enabled) {
        return res.status(404).json({
            error: "Route not found"
        });
    }

    if (!req.is("application/json")) {
        return res.status(415).json({
            error: "Content-Type must be application/json"
        });
    }

    res.setHeader(
        "Cache-Control",
        "no-store"
    );

    return next();
}

module.exports = evaluationGuard;