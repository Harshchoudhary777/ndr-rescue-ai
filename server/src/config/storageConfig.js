const path = require("node:path");

const STORAGE_CONFIG = {
    DATA_DIR: process.env.DATA_DIR
        ? path.resolve(process.env.DATA_DIR)
        : path.resolve(__dirname, "../../data"),

    STATE_KEY: process.env.STATE_KEY,

    ALGORITHM: "aes-256-gcm",

    IV_LENGTH: 12
};

module.exports = STORAGE_CONFIG;