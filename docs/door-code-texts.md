# Door codes by text (The SMS Works)

Guests with a UK mobile number can be texted their door code at the same time as the check-in email, 30
minutes before check-in. It's off until `SMS_WORKS_TOKEN` is set.

## Switching it on

1. Open an account at [thesmsworks.co.uk](https://thesmsworks.co.uk). New accounts have some free texts.
2. Make an API key there and copy the token (JWT).
3. In Vercel, add it to the live project as `SMS_WORKS_TOKEN` and redeploy.
4. Add the number guests can ring on the Team page, under "Number to call on arrival".
5. Change the date at the top of the privacy policy (`PRIVACY_UPDATED` in `app/privacy/page.tsx`).

Setting the token also changes the wording in the FAQs, check-in help, booking terms, privacy policy and
guest emails. Remove it to switch texts off again.

The demo never sends texts, and doesn't need the token. It shows them at `/demo/emails`.

## How it works

- The email is still the main copy. A text that fails never holds it up.
- Texts come from "MhdCentral" (11 characters at most, no spaces), so guests can't reply to them.
- The check-in job (every 15 minutes) sends each one when it's due. Nothing is queued with The SMS Works, so
  there's nothing to stop if a booking is cancelled or the code changes.
- "Send now" and "Resend" on Bookings, and changing a code that's already gone out, send the text again too.
- The job then asks if it arrived. If it failed, or there's no answer after about half an hour, the hosts are
  emailed once with the guest's number.
- Numbers outside the UK get the email only. Those texts cost more, aren't refunded if they fail, and some
  countries need the sender's name registered first.
