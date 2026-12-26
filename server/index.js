const express = require("express");

const path = require("node:path");

const {
    initializeDatabase
} = require("./src/storage/database");

const evaluationRoutes =
    require("./src/routes/evaluationRoutes");

const opsRoutes =
    require("./src/routes/opsRoutes");

const demoRoutes =
    require("./src/routes/demoRoutes");

const requestLogger =
    require("./src/middleware/requestLogger");

const securityHeaders =
    require("./src/middleware/securityHeaders");

const {
    errorHandler,
    notFoundHandler
} = require("./src/middleware/errorHandler");

const {
    startScheduler,
    stopScheduler,
    getSchedulerStatus
} = require("./src/jobs/jobScheduler");

const logger =
    require("./src/utils/safeLogger");

const app = express();

const PORT = Number(
    process.env.PORT ?? "5000"
);

if (
    !Number.isInteger(PORT) ||
    PORT < 1 ||
    PORT > 65535
) {
    throw new Error(
        "Invalid PORT: expected an integer between 1 and 65535."
    );
}

app.disable("x-powered-by");

app.use(requestLogger);

app.use(securityHeaders);

app.use(
    express.json({
        limit: "32kb",
        strict: true
    })
);

initializeDatabase();

app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok",

        service: "NDR Rescue AI",

        storage: "initialized",

        scheduler:
            getSchedulerStatus().running,

        timestamp:
            new Date().toISOString()
    });
});

app.use(
    "/api/eval",
    evaluationRoutes
);

app.use(
    "/api/ops",
    opsRoutes
);

app.use(
    "/api/demo",
    demoRoutes
);

app.use(
    express.static(
        path.join(__dirname, "public")
    )
);

app.use(notFoundHandler);

app.use(errorHandler);

const server = app.listen(PORT, () => {
    console.log(
        `NDR Rescue AI running on port ${PORT}`
    );

    logger.info("SERVER_STARTED", {
        success: true
    });

    startScheduler();
});

server.on("error", (error) => {
    logger.error("SERVER_START_FAILED", {
        errorCode:
            error.code || "UNKNOWN"
    });

    process.exitCode = 1;
});

let shuttingDown = false;

function shutdown() {
    if (shuttingDown) {
        return;
    }

    shuttingDown = true;

    logger.info(
        "SERVER_SHUTDOWN_STARTED"
    );

    stopScheduler();

    server.close(() => {
        logger.info(
            "SERVER_SHUTDOWN_COMPLETED"
        );

        process.exit(0);
    });

    setTimeout(() => {
        process.exit(1);
    }, 15000).unref();
}

process.once("SIGTERM", shutdown);

process.once("SIGINT", shutdown);

module.exports = app;