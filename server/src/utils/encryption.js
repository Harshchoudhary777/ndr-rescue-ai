const crypto = require("node:crypto");

const STORAGE_CONFIG = require("../config/storageConfig");

function getEncryptionKey() {
    const secret = STORAGE_CONFIG.STATE_KEY;

    if (!secret || !/^[a-fA-F0-9]{64}$/.test(secret)) {
        throw new Error(
            "STATE_KEY must be a 64-character hexadecimal key"
        );
    }

    return Buffer.from(secret, "hex");
}

function encrypt(data) {
    const key = getEncryptionKey();

    const iv = crypto.randomBytes(
        STORAGE_CONFIG.IV_LENGTH
    );

    const cipher = crypto.createCipheriv(
        STORAGE_CONFIG.ALGORITHM,
        key,
        iv
    );

    const encrypted = Buffer.concat([
        cipher.update(JSON.stringify(data), "utf8"),
        cipher.final()
    ]);

    const authTag = cipher.getAuthTag();

    return JSON.stringify({
        version: 1,
        iv: iv.toString("hex"),
        authTag: authTag.toString("hex"),
        content: encrypted.toString("hex")
    });
}

function decrypt(encryptedData) {
    const key = getEncryptionKey();

    const record = JSON.parse(encryptedData);

    const decipher = crypto.createDecipheriv(
        STORAGE_CONFIG.ALGORITHM,
        key,
        Buffer.from(record.iv, "hex")
    );

    decipher.setAuthTag(
        Buffer.from(record.authTag, "hex")
    );

    const decrypted = Buffer.concat([
        decipher.update(
            Buffer.from(record.content, "hex")
        ),
        decipher.final()
    ]);

    return JSON.parse(decrypted.toString("utf8"));
}

module.exports = {
    encrypt,
    decrypt,
    getEncryptionKey
};