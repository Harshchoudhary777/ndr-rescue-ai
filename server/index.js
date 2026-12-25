
const express = require("express");

const app = express();

const PORT = Number(process.env.PORT ?? "5000");

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error("Invalid PORT: expected an integer between 1 and 65535.");
}

app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        service: "NDR Rescue AI"
    });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
// NDR Rescue AI backend