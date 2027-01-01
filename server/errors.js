// An error whose message is safe to show to visitors. Any other error becomes a general message.
exports.fail = (code, message) => Object.assign(Error(message), { code, shown: message });
