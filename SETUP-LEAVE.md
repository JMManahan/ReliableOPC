# Leave requests setup (Firestore database)

Leave requests are stored in Firebase's **Firestore** database. Do these steps once, in the same Firebase project you used for the login. About 5 minutes.

1. **Create the database**: *Build → Firestore Database → Create database*. Choose **production mode** and a nearby location (e.g. Singapore, `asia-southeast1`).
2. **Publish the security rules** (this is what keeps requests private): *Firestore Database → Rules* tab → delete everything there → paste the full contents of **firestore.rules** from this project → **Publish**.
   - Employees can only create requests for themselves and read their own. They can cancel a request only while it is pending.
   - Only admins can approve or reject, and approving/rejecting can't change anything else on the request.
3. **Choose your admins**: in *Authentication → Users*, copy the admin's **User UID**. Then *Firestore Database → Start collection* → Collection ID: `admins` → Document ID: *paste the UID* → add any one field (e.g. `role` = `admin`) → Save. Repeat for each admin. An admin sees a **Review requests** tab in the portal.
   - Nobody can make themselves an admin from the website; this can only be done here in the console.
4. **Test**: sign in as an employee → submit a request → sign in as an admin → open *Review requests* → Approve or Reject. The employee sees the new status immediately.

## Good to know
- Days are counted as **calendar days** (every day from start to end, inclusive).
- The first time an employee submits, their full name is saved to their account and shown in the portal greeting.
- To remove an admin, delete their document in the `admins` collection.
- Not included yet (can be added): email notifications to admins, leave balances, a calendar view.


---
# Part 2: email notifications, leave balances, team calendar

## A. Update your security rules (required)
Firestore Database → Rules → select everything, paste the new contents of **firestore.rules**, Publish. (It adds read-only `settings` and `balances`, and the `calendar`.) If the editor shows a parse error, type the first line `rules_version = '2';` by hand and paste the rest.

## B. Team calendar (no extra setup)
Approving a request adds the person's **name and dates only** to a shared calendar that every signed-in employee can see (never the reason or type of leave); rejecting or changing the decision removes it. Requests you approved *before* this update are not on the calendar yet: open them in *Review requests → Change decision* and Approve again.

## C. Leave balances
- Allowances are set in **js/leave-config.js** (`allowance`). **The numbers there are placeholders: change them to your real policy.** Only types listed there are limited; others (unpaid, maternity/paternity, etc.) are unlimited.
- Change them without editing code (optional): Firestore → collection `settings` → document `leave` → field `allowance` (type *map*), e.g. `Vacation Leave` = 12. This overrides the file.
- One person with a different allowance (e.g. a new hire): Firestore → collection `balances` → document ID = that employee's **UID** → fields like `Vacation Leave` = 6 (type *number*).
- Used days = **approved** requests whose start date is in the current year. Pending days are shown separately. Submitting more than the remaining balance asks the employee to confirm; admins still decide.
- Admins get a **Balances** tab listing everyone who has submitted a request.

## D. Email notifications (EmailJS)
Uses the same EmailJS account as your contact form (js/leave-config.js already has the service and key). Create **two new templates** in EmailJS → Email Templates → Create:

**Template 1: new request (to admins)** — *To Email:* `{{to_email}}` · *Subject:* `New leave request from {{employee_name}}`
```
{{employee_name}} ({{employee_email}}) submitted a leave request.

Type: {{leave_type}}
Dates: {{start_date}} to {{end_date}} ({{days}} day(s))
Reason: {{reason}}

Review it here: {{portal_link}}
```
**Template 2: decision (to the employee)** — *To Email:* `{{to_email}}` · *Subject:* `Your leave request was {{status}}`
```
Hi {{employee_name}},

Your {{leave_type}} request for {{start_date}} to {{end_date}} ({{days}} day(s)) was {{status}} by {{decided_by}}.

Note: {{admin_note}}

View it here: {{portal_link}}
```
Then copy each template's ID into **js/leave-config.js** (`tplNew` and `tplDecision`).

**Who gets the "new request" email?** Firestore → collection `settings` → document ID `leave` → field `adminEmails` (type *array*) → add each admin's email as a string. Only signed-in employees can read this list, so it is not public.

**Limits to know:** emails are sent from the browser through EmailJS (free plan has a monthly cap), so if someone closes the tab the instant they click, an email could be missed. The request itself is always saved. If emails ever fail, nothing breaks. For guaranteed delivery you would move this to a server (Firebase Cloud Functions, which needs a paid Blaze plan).


---
# Part 3: managing events from the portal (admins)

## A. Republish the security rules (required)
Firestore Database → Rules → select all → paste the new **firestore.rules** → Publish. (If the editor shows a parse error: type line 1 `rules_version = '2';` by hand and paste the rest.)

## B. Use it
Sign in as an admin → **Employee Portal → Events** tab.
- **+ New event**: title, category (pick one or type a new one; it becomes a filter on the Events page), date, optional date text (e.g. "March 2024"), location, short summary, full description (blank line = new paragraph), key highlights (one per line), **cover photo** (required), up to **5 gallery photos**, an optional button (e.g. "Register" + link), and two switches: **★ Highlight** and **Published** (untick for a draft).
- **Make highlight / Remove highlight**: one click per event. Several highlights rotate in the banner.
- **Highlight settings**: how many highlights to show (1–5), seconds per highlight, auto-rotate on/off.
- **Publish / Unpublish**, **Duplicate** (copy saved as a draft, handy for recurring events), **Edit**, **Delete**, **View** (opens the public page).
- **First time:** click **Import the existing events** to copy the events from js/events-data.js into the database. From then on the website shows what is in the database (not the file), so sample events disappear unless you import them.

## C. Good to know
- **Photos are resized in your browser and stored in the database itself** (cover ≈ 800 px, gallery ≈ 1000 px). That keeps this free and needs no extra setup, but it's why galleries are limited to 5 photos per event. For big galleries later, we can switch to Firebase Storage (needs the paid Blaze plan).
- Public visitors read events directly from your database (published ones only). Each page view counts as a few reads on Firebase's free plan (50,000 reads/day), which is plenty for a company site.
- If the database can't be reached, the site falls back to js/events-data.js so the Events page is never empty.
- Draft events are only visible to admins, and a draft's gallery isn't public either.


---
# Part 3: Requisition & Liquidation

**Setup:** only one step. Firestore Database → Rules → paste the new contents of **firestore.rules** → Publish (it adds `counters` and `requisitions`). No other settings; the same admins who approve leave also approve requisitions.

**How it works**
1. **Employee → Requisitions tab → New requisition**: name, department, date, type (Reimbursement / Cash advance / Other), line items (date, description, amount), payee and optional bank/account no. Slip numbers are automatic: `RQ-2026-0001`.
2. **Admin → Review requisitions**: Approve or Reject (with an optional note). The approver's name prints on the slip.
3. **Liquidation** (after approval): the employee clicks **Liquidate**, enters the actual amount spent per item (and any extra expenses). The system shows the balance: **for return** (excess to give back) or **for refund** (company owes the employee). Number: `LQ-2026-0001`.
4. **Admin confirms** the liquidation after the excess is returned / refund is settled.
5. **Print**: *Print requisition*, *Print liquidation form* (blank actual column if not yet liquidated, so it can be filled by hand), or *Print both* (stacked on one page like your sample). In the print window choose A4 / Letter and "Save as PDF" if you want a file.

**Good to know**
- Signatures (Approved by / Received by / Liquidated by) are left as lines for hand-signing; the approver's and employee's names are printed above them.
- The bank/account number is optional and visible only to the employee and admins. Don't enter card numbers.
- Money handling is tracked here, but actual cash/bank transfers still happen outside the system.
- Not included yet: email notifications for requisitions and attaching receipt photos.


## Part 3b: editing and monthly reports
**Setup:** republish **firestore.rules** again (it adds two edit rules). Nothing else.

**Editing**
- **Requisition:** *Edit* appears while it is still **Pending**. It loads the slip into the form; *Save changes* updates the same slip (same RQ number, marked "edited"). Once an admin approves or rejects it, it can no longer be edited. Cancel is still available only while pending.
- **Liquidation:** *Edit liquidation* appears after you submit one and stays until an admin clicks **Confirm liquidation**. The LQ number stays the same.
- Nobody can edit someone else's slip; the rules enforce this on the server.

**Monthly report**
- **Admins:** new **Reports** tab. Pick a month and year to see totals (filed, approved, pending, rejected, awaiting liquidation, total expenses, for return, for refund) and a per-employee breakdown. Buttons: **Download CSV** (one row per requisition), **Itemized CSV** (one row per line item, with actual spending), and **Print report**.
- **Employees:** *Export month (CSV)* at the top of "My requisitions" exports only their own.
- A requisition belongs to the month of its **slip date**. CSV files open in Excel / Google Sheets.


---
# Part 4: roles (admin vs super admin) and tab highlights

**Setup:** republish **firestore.rules**, then set roles in Firestore → collection `admins` → each person's document (the document ID is their UID).
- Field `role` = `admin` → can see: Leave requests, Team calendar, Balances, Requisitions, Review requests, Review requisitions, Reports.
- Field `role` = `superadmin` (exactly this spelling) → everything above **plus the Events tab** (and only super admins can create, edit or delete events).
- **Important:** until you set `role` = `superadmin` on your own document, you will not see the Events tab.
- Regular employees see: Leave requests, Team calendar, Requisitions.

**Tab highlights:** *Review requests* and *Review requisitions* turn amber with a pulsing dot while something is waiting (a pending leave request, a pending requisition, or a liquidation to confirm). They return to normal once everything is approved or rejected.

**Form mode:** every leave request and every requisition has **View as form**, which opens it as the paper form in a pop-up (requisitions also switch to the liquidation report once approved) with Print buttons.

**Printing tip:** if the browser adds a date/title line at the top and bottom of the printout, untick "Headers and footers" in the print window (the newest version already minimises this).
