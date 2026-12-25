// A normal Gmail account may send about 500 emails a day. The same account sends
// the registration and decision emails, so partner emails stop a little earlier.
export const DAILY_LIMIT = 400

// Vercel accepts requests up to 4.5 MB, and base64 makes a file a third larger.
export const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024
