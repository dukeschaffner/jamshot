


> Status: **implemented** (local smoke-tested). Remaining ops: apply migration on test/prod, set `RESEND_*` secrets when cutting over from SMTP, deploy marketing-campaigns Lambda + CDK construct.

- new admin site feature to send out marketing emails to users or an email list
- must use an abstraction layer so we can easily switch to a different email service provider if we want to
    - use resend for now
- admins create a campaign with:
    - name
    - subject
    - body (html)
    - audience


### Body
simple html input, with preview of the email

#### Variables
- admins can put variable placeholders in the body, and they will be replaced with the actual value when the email is sent
- {{user_name}} (for user emails only - not waitlist emails)
- {{track_title}}
- {{track_url}}
- {{competition_name}}
- {{competition_url}}

### Audience
audience can be pulled from users OR waitlist table (not both)
- admins should be able to set filters to curate the audience, like:
Account

All users
Free users
Basic
Premium
Supporters
Verified artists
Email verified
Created before/after date
Created between dates

Activity

Active in last 7 days
Active in last 30 days
Has uploaded a track
Has collaborated
Has liked a track
Has followed someone
Hasn't uploaded yet
Hasn't logged in recently

Competition

Entered competition
Won competition
Hasn't entered competition


something like: 
"Active Artists"
Email verified
AND
Uploaded ≥ 1 track
AND
Active within 30 days


also: 
New users
Inactive users
Free users
Premium users
Competition participants
Artists
Rob's followers
Early adopters

Allow admins to save named audiences for easy reuse
Allow admins to press a button to see how many users are in an audience


### Sending the email
- button: "Next: Preview and Confirm"

- show desktop and mobile preview
- require admin to send test email to themselves first (should just be able to send to current logged in user)
- Send button: "Send to 1,234 users" with confirmation dialog "Are you sure you want to send this email to 1,234 users?" - number based on audience


### Other
- new route group in the api: /admin/marketing
- need analytics (opens, clicks, bounces, unsubscribes)
- let users and email list members unsubscribe from emails
    - users can manage marketing emails in their account settings
    - email list members (waitlist) can unsubscribe from the email list in the email itself
- keep campaign history
    Who created it
    When it was created
    Audience definition
    Number of recipients
    Subject
    Content
    Send time
    Results
- we will basically be repurposing the waitlist table for this, so feel free to change that table as needed. the waitlist table will become the email marketing list. you can even rename to something that makes more sense.
- don't send emails to bounced/complained emails
- Batching, rate limits, retries, bounce handling, and idempotency are where campaigns go wrong. Plan for a send job (queue / Lambda) rather than “admin clicks Send and loops recipients in the request.”