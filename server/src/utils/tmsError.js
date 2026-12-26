class TmsError extends Error {
    constructor(message, status = 503, retryAfter = null) {
        super(message);

        this.name = "TmsError";
        this.status = status;
        this.retryAfter = retryAfter;
    }
}

module.exports = TmsError;