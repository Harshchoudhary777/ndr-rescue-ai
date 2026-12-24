const express = require("express");

const app = express();

const PORT = 5000;

app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        service: "NDR Rescue AI"
    });
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
