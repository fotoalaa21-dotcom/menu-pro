import * as webpush from "web-push";
import fs from "fs";

// Generate or retrieve current ephemeral key pair securely in memory
// Note: To persist without printing to chat or console logs, use exportScript below.
export const currentVapidKeys = webpush.generateVAPIDKeys();
