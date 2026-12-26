const fs = require("node:fs");

const path = require("node:path");

const { randomUUID } = require("node:crypto");

const STORAGE_CONFIG = require("../config/storageConfig");

const {
    encrypt,
    decrypt,
    getEncryptionKey
} = require("../utils/encryption");

const conversations = new Map();

function initializeDatabase() {
    getEncryptionKey();

    fs.mkdirSync(STORAGE_CONFIG.DATA_DIR, {
        recursive: true,
        mode: 0o700
    });

    const files = fs.readdirSync(
        STORAGE_CONFIG.DATA_DIR
    );

    for (const file of files) {
        if (!file.endsWith(".enc")) {
            continue;
        }

        const filePath = path.join(
            STORAGE_CONFIG.DATA_DIR,
            file
        );

        const encryptedData = fs.readFileSync(
            filePath,
            "utf8"
        );

        const conversation = decrypt(encryptedData);

        conversations.set(
            conversation.id,
            conversation
        );
    }

    console.log(
        `Storage initialized: ${conversations.size} conversations`
    );
}

function saveConversation(conversation) {
    if (
        !conversation?.id ||
        !/^[a-f0-9-]{36}$/i.test(conversation.id)
    ) {
        throw new Error("Invalid conversation ID");
    }

    const record = {
        ...conversation,
        updatedAt: new Date().toISOString()
    };

    const filePath = path.join(
        STORAGE_CONFIG.DATA_DIR,
        `${record.id}.enc`
    );

    const temporaryPath =
        `${filePath}.${randomUUID()}.tmp`;

    const encryptedData = encrypt(record);

    try {
        fs.writeFileSync(
            temporaryPath,
            encryptedData,
            {
                encoding: "utf8",
                mode: 0o600,
                flush: true
            }
        );

        fs.renameSync(temporaryPath, filePath);

        conversations.set(
            record.id,
            structuredClone(record)
        );

        return structuredClone(record);
    } finally {
        if (fs.existsSync(temporaryPath)) {
            fs.unlinkSync(temporaryPath);
        }
    }
}

function getConversation(id) {
    const conversation = conversations.get(id);

    return conversation
        ? structuredClone(conversation)
        : null;
}

function getAllConversations() {
    return Array.from(
        conversations.values(),
        conversation => structuredClone(conversation)
    );
}

function findConversationByReference(reference) {
    for (const conversation of conversations.values()) {
        if (conversation.reference === reference) {
            return structuredClone(conversation);
        }
    }

    return null;
}

module.exports = {
    initializeDatabase,
    saveConversation,
    getConversation,
    getAllConversations,
    findConversationByReference
};