// The emails the API sent, read from the mail catcher of e2e/compose.yml (Mailpit), which
// playwright.config.ts points the API at.
import { expect } from '@playwright/test';

/** Mailpit's HTTP API. */
const MAILPIT_URL = 'http://127.0.0.1:8025';

type Message = { ID: string; Subject: string };

/** The emails sent to `address`, newest first; none if Mailpit can't be reached. */
const emailsTo = async (address: string): Promise<Message[]> => {
  const query = encodeURIComponent(`to:"${address.toLowerCase()}"`);
  try {
    const response = await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`);
    return response.ok ? ((await response.json()) as { messages: Message[] }).messages : [];
  } catch {
    return [];
  }
};

/**
 * The newest email with a code to `address`, once one has arrived whose code isn't `previous`.
 * The API sends it before it answers, so it is usually there at once.
 */
export const verificationEmail = async (address: string, previous?: string) => {
  let email: { subject: string; code: string } | undefined;
  await expect
    .poll(
      async () => {
        const [newest] = await emailsTo(address);
        const code = newest && /\b\d{8}\b/.exec(newest.Subject)?.[0];
        email = code && code !== previous ? { subject: newest.Subject, code } : undefined;
        return email !== undefined;
      },
      { message: `an email with a new code to ${address} in Mailpit (e2e/compose.yml)` },
    )
    .toBe(true);
  return email!;
};

/** The newest email to `address` about a password change, with its text, once one has arrived. */
export const passwordChangedEmail = async (address: string) => {
  let message: Message | undefined;
  await expect
    .poll(
      async () => {
        message = (await emailsTo(address)).find(({ Subject }) =>
          /password was changed/.test(Subject),
        );
        return message !== undefined;
      },
      { message: `an email about a password change to ${address} in Mailpit (e2e/compose.yml)` },
    )
    .toBe(true);
  const response = await fetch(`${MAILPIT_URL}/api/v1/message/${message!.ID}`);
  return { subject: message!.Subject, text: ((await response.json()) as { Text: string }).Text };
};
