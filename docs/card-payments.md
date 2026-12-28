# Card payments (SumUp)

Guests can pay for an accepted booking by card, Apple Pay or Google Pay on SumUp's own page.
Bank transfer stays as the other option. It's all off until both of these are set in Vercel:

| Variable | What it is |
| --- | --- |
| `SUMUP_API_KEY` | API key for the SumUp account |
| `SUMUP_MERCHANT_CODE` | That account's merchant code |

Setting them also changes the wording on the home page, FAQs, booking terms and privacy policy.
Remove either one to switch card payments off again.

**The demo site must use a sandbox account's key and code, never the live ones.** Set
`NEXT_PUBLIC_SITE_URL` as well, because SumUp reports payments to that address.

## Trying it

1. In SumUp's [developer settings](https://me.sumup.com/settings/developer?tab=sandboxes), create a sandbox
   account and an API key for it.
2. Add the key and merchant code to the demo project in Vercel and redeploy.
3. On the demo, accept a request and open the link in the email at `/demo/emails`.
4. Pay with a [test card](https://developer.sumup.com/online-payments/testing/). No money moves.
   Totals of £11, £42.01, £42.76 and £42.91 always fail.
   `4200 0000 0000 0091` is accepted and `4012 0010 3746 1114` is declined. After a decline, SumUp's page
   offers "Try Again". SumUp's page says "Test mode" when the account is a sandbox.

## How it works

- The acceptance email links to `/pay/<token>`. The token is the booking's id and a signature made with
  `NEXTAUTH_SECRET`, so changing that secret breaks links already sent. Hosts can copy the link on Bookings.
- "Pay by card" opens a SumUp checkout, which lasts 30 minutes. The link in the email doesn't run out: it
  opens a new checkout when needed, and closes the old one.
- A booking is only marked paid after asking SumUp's API and checking the amount, currency, reference and
  account. That happens when SumUp calls us, when the guest comes back, and in the morning job.
- Paid twice, or paid after cancelling: the hosts are emailed to check it in SumUp.
- Refunds are made by hand in SumUp. Cancelling a booking says how much to pay back.
