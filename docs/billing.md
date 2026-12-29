# Free trial and subscription

One subscription per care circle, paid by whoever created it. Paddle takes the payment.
Everything is off until `private.billing_settings` says otherwise, and no key or secret
belongs in this repository: they go in that table, through Supabase's SQL editor.

## Rules

- The trial starts when a circle's first medicine is added, or when billing is turned on, whichever is later.
- From `remind_on_day`, the creator sees when the trial ends and the price.
- After it ends unpaid, new medicines, doses and check-ins are refused by the database. Reading, downloading, undoing, correcting or stopping a medicine, and the emergency card still work. Missed-dose reminders stop.
- A failed payment doesn't end access. Paddle retries, and ends the subscription if it can't collect.
- A circle can't be deleted while its subscription would still renew.

`PRICE`, `TRIAL_DAYS` and `REFUND_DAYS` in `src/lib/plan.ts` are only what the pages say. The amount is set on the price in Paddle, and the trial length in the settings row.

## Turning it on

1. In Paddle: create the product and a monthly price (no Paddle trial), a client-side token, and a notification destination for `https://<site>/api/paddle` with all `subscription.*` events. Approve the site's domain and set the default payment link to `https://<site>/subscribe`.
2. Rehearse with a sandbox account and one circle:

   ```sql
   insert into private.billing_settings (enabled_at, only_circle, environment, client_token, price_id, portal_url, webhook_secret)
   values (now(), '<circle id>', 'sandbox', 'test_...', 'pri_...', 'https://sandbox-customer-portal.paddle.com/cpl_...', 'pdl_ntfset_...');
   ```

3. Subscribe, cancel, and check `select * from private.subscriptions`.
4. Go live, in one transaction, with the live account's values:

   ```sql
   begin;
   delete from private.subscriptions;  -- only sandbox ones exist at this point
   insert into private.free_circles values ('<circle id>');  -- any circle that never pays
   update private.billing_settings set enabled_at = now(), only_circle = null, environment = 'production',
     client_token = 'live_...', price_id = 'pri_...', portal_url = 'https://customer-portal.paddle.com/cpl_...', webhook_secret = 'pdl_ntfset_...';
   commit;
   ```

5. Take out "free while we're testing" from the home page, `/pricing`, `/refunds` and the Terms.

To stop asking anyone to pay: `update private.billing_settings set enabled_at = null;`. Existing subscriptions keep renewing in Paddle until they're cancelled there.
