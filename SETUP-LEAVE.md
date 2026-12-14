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


---
# Part 5: balances for everyone, super admin adjustments, yearly reset

**Setup:** republish **firestore.rules** (adds `users`, `leavePeriod`, `balanceLog` and lets super admins edit `balances`).

**Everyone is listed.** Each person's name and email are saved to a small `users` profile the first time they sign in after this update, so the Balances tab lists them even with no leave requests. Employees who have **never signed in** are not known to the system yet, so they appear after their first sign-in. (Firebase does not let a website list accounts it has never seen.)

**Leave year and automatic reset.** The leave year runs **March 1 to the end of February**. Days used are counted only from approved leave starting inside the current leave year, and any days a super admin added or removed also expire, so on **March 1 every balance resets by itself**. No scheduled job is needed, and old requests are kept as history. (Leave starting in January or February still counts toward the leave year that began the previous March.)

**Super admin controls (Balances tab):**
- **Adjust**: pick a leave type, **Add days** or **Remove days**, the number of days (halves allowed) and an optional note. It changes that person's allowance for the current leave year.
- **History**: every adjustment with date, who did it and the note.
- **Reset all balances now**: starts a fresh period from today for everyone (used days restart, adjustments are cleared). It does **not** delete any leave requests, which stay as records.
Admins (not super admins) can view the Balances tab but not change it.


---
# Part 6: digital signature on leave requests

**Setup:** republish **firestore.rules** (it lets an employee add a signature to their own pending request, once).

**How it works**
1. After an employee submits a leave request, a **Sign** pop-up opens with a blank white box. They draw their signature with a finger, stylus or mouse, then tap **Save signature** (**Clear** starts over).
2. The signature is saved as a small image on the request and appears **above the employee's printed name** on the *EMPLOYEE'S SIGNATURE* line, both in **View as form** and when printed. The name is the **full name** typed in the form, never the email address.
3. **Sign later** keeps the request unsigned. A **Sign** button then stays on that request (while it is pending) so it can be signed afterwards. Once an admin has decided, a request can no longer be signed.
4. Employees, admins and super admins all use the same form and the same signing step.


---
# Part 7: admin signatures (approving and confirming)

**Setup:** republish **firestore.rules** (the approve / confirm updates now also save the admin's name and signature).

**Approving**
- **Review requests** and **Review requisitions**: clicking **Approve** opens a sign box with a blank white area. The admin draws their signature and checks their **full name** (the first time it is empty, so they type it once and it is remembered for next time), then **Save signature**. Only then is the request approved. **Cancel** closes the box without approving.
- The signature appears above the admin's name on the **APPROVED BY** line of the leave form and the requisition slip (on screen in **View as form** and when printed). The name printed is the admin's name, never the email address.
- **Reject** does not ask for a signature; it records the admin's name.

**Confirming a liquidation**
- In **View as form** on a requisition with a submitted liquidation, admins now see a **Confirm liquidation** button (the one on the request card still works too). It opens the same sign box. After saving, the form switches to the liquidation report showing the signature and name on its **APPROVED BY** line.
- The liquidation report's APPROVED BY line shows the admin who **confirmed** the liquidation.

**Older records:** requests approved before this update have no signature and may show the approver as an email address, because no name was saved then. Re-approve (via *Change decision* for leave) if you want them signed.


---
# Part 8: receiving an approved requisition

**Setup:** republish **firestore.rules** (adds the employee's "received" signature and locks the approval once received).

**How it works**
1. When an admin **approves** a requisition, the employee's card shows a **Receive** button (next to *Liquidate*).
2. Tapping **Receive** opens the sign box with a blank white area. The employee draws their signature and taps **Save signature**. **Cancel** closes it without marking anything.
3. The signature appears above the employee's printed name on the **RECEIVED BY** line of the requisition slip, and the **AMOUNT RECEIVED** line is filled with the approved total. This shows in **View as form** and when printed. The name printed is the name on the requisition ("Requested by"), never the email address.
4. The card then shows "Received by …" and the Receive button disappears. It can only be done once, and only by the employee who filed the requisition.
5. After receipt, the admin's approval is locked so a slip that was already received cannot be changed to rejected.

Receiving and liquidating are separate: *Liquidate* is still available as before.


---
# Part 9: signing a liquidation

**Setup:** republish **firestore.rules** (a liquidation must now carry the employee's signature).

**How it works**
1. After a requisition is approved, the employee taps **Liquidate**, enters the actual amounts and extra expenses as before, and taps **Submit liquidation**.
2. A sign box opens with a blank white area. The employee draws their signature and taps **Save signature**. The liquidation is submitted only after signing. **Back** returns to the amounts without submitting.
3. The signature appears above the employee's name on the **LIQUIDATED BY** line of the liquidation report (in **View as form** and when printed). The printed name is the name on the requisition ("Requested by"), never the email address.
4. **Edit liquidation** (allowed until an admin confirms it) also asks for a fresh signature, because the figures changed.
5. The admin's confirmation signature on the **APPROVED BY** line works as before.

Liquidations submitted before this update have no employee signature (the line prints blank).


---
# Part 10: Settings (super admin only)

**Setup:** republish **firestore.rules** (new: `accountStatus`, `audit`, role management, settings editing, and the "disabled account" check). Then open the portal as a super admin: a **Settings** tab appears.

## Accounts
- Lists everyone who has signed in. Per person: **role** (Employee / Admin / Super admin) and **Disable / Enable account**. You cannot change your own role or disable yourself.
- **How disabling works:** it adds a record that makes the database refuse every read and write for that person right away, and the portal signs them out (immediately if they are online within about 2 minutes, otherwise at their next sign-in with the message "Your account has been disabled"). It does **not** delete or lock their Firebase login itself. To lock the login completely as well, also disable the user in *Firebase console → Authentication → Users*.
- Role changes take effect the next time that person opens the portal.

## Who's online
Shows who has the portal open (checks in every 2 minutes while the tab is visible; "Online now" = within 5 minutes), plus who was active in the last 24 hours and when each person was last seen. It only covers the login/portal pages, not the public website.

## Audit trail
A log of sign-ins/outs, leave and requisition actions (submit, approve, reject, receive, liquidate, confirm, cancel, edits), balance changes, account/role changes and settings changes: who, what, when. Filter, search, **Download CSV**, **Show 200 more**. Entries cannot be edited or deleted.
- Limit to know: the website writes these entries itself, so someone with technical skill could bypass the logging by talking to the database directly. For a tamper-proof log, the next step is server-side functions (needs the paid Firebase plan).
- Entries accumulate. If volume grows, you can later set a Firestore time-to-live policy or archive via CSV.

## System
- **Announcement banner** shown to everyone at the top of the portal.
- **Auto sign-out** after N minutes of inactivity (0 = off): protects shared or forgotten computers.
- **Leave settings:** yearly allowance per leave type, and the admin emails that receive "new leave request" notifications (no more editing Firestore by hand).

## Notes
- Online checks add roughly one small database write every 2 minutes per open portal; for a team of about 20 this stays well inside the free Firebase quota.
- Other ideas for later: scheduled automatic backups, an in-app admin-to-employee message/announcement history, and the chat box.


---
# Part 11: Chat (company chat, channels, direct messages)

**Setup:** republish **firestore.rules** (adds `chats`, messages, `directory` and `chatRead`). Nothing else. Everyone then gets a **Chat** button at the top right of the portal.

**What it does** (real time, text only)
- **Company chat:** one shared room for everyone who is signed in. It is created automatically the first time someone opens Chat.
- **Channels (super admins create them):** *+ New* next to "Channels". Choose who can see it: **Everyone**, **Admins only** (e.g. an "Admins" channel), or **Selected people** (e.g. "Cebu branch", "Sales": tick the members). Super admins can edit or delete a channel (deleting removes all its messages).
- **Direct messages:** *+ New* next to "Direct messages", pick a person. Only the two of them can read it; super admins cannot.
- **Where it lives:** tapping **Chat** opens a panel docked on the right side, about **one third of the screen**, so you can keep working in the other tabs. It stays open while you switch tabs until you close it with ×; the tabs then use the full width again. On computers it remembers whether it was open. On phones and narrow screens it opens full-screen.
- **Unread:** the **Chat** button shows an amber count while any conversation has unread messages, and unread conversations are bold with an amber dot.
- Enter sends on a computer (Shift+Enter for a new line); on a phone use the Send button. Links are clickable. Long histories load the newest 50 messages, with **Load earlier messages**.
- **Deleting:** you can delete your own messages; super admins can also delete messages in the company chat and channels (never in direct messages).

**Who appears in the people list:** everyone who has signed in since this update (like the Balances tab). New people show up the first time they sign in.

**Things to know**
- Alerts happen inside the portal only (badge/dot while it is open). Alerts when the portal is closed need extra setup; ask if you want them.
- Not included: photos/files, editing a sent message, read receipts, typing indicators, message search.
- **Privacy:** direct messages are private from other employees and from super admins in the app, but whoever owns the Firebase project can read all data in the Firebase console. Tell staff chat is for work and not for confidential matters.
- Cost: each message is a couple of small database writes, so a team of about 20 stays well within Firebase's free quota.


---
# Part 12: profiles, designations and chat colours

**Setup:** republish **firestore.rules** (adds profile fields, lets everyone see roles for chat, and lets super admins set designations). Then each person simply signs in again.

**Chat names**
- Names appear as **Name - Designation**, e.g. *JM Manahan - Super Admin*, *Marie Grace - Admin*, *Tito Cervera - TSR/Monitoring*.
- **Colours:** super admins are **purple**, admins are **blue**, everyone else teal (name, designation and message bubble). Each person also has a small round avatar with their initials in their chosen colour.
- The designation shown is the one a super admin typed for that person; if none, admins and super admins show "Admin" / "Super Admin" and employees show nothing.

**Profile (👤 button beside Chat, for everyone)**
- **Display name:** used in chat and in the welcome message (and pre-filled in forms). The designation is visible but cannot be edited by the person.
- Also: avatar colour, a short **status message** (shown in direct messages), a **chat sound** on/off for this device, **Email me a password reset link**, and **Sign out**.

**Super admin: Settings > Accounts > Edit name & designation**
- Change a person's **name** (their welcome name; also shown in chat and in the Accounts / Who's online lists) and their **designation** (shown in chat). Changes are recorded in the audit trail.
- Chat updates live; a person's welcome message changes the next time they open the portal.
- Note: if a person later edits their own name in their profile, that new name is used. Printed forms still use the name typed on each form.

**Roles are now visible to everyone signed in** (needed to colour names in chat); nothing else about the Admins list is exposed.


---
# Part 13: daily tracker, editable chat messages, clock

**Setup:** republish **firestore.rules** (adds the `tracker` collection and changes chat messages to edit-only). Nothing else.

**Daily Tracker (new tab, everyone)**
- The first time a person opens the portal each day without a tracker entry, a **required pop-up** appears (no close button; the only other option is Sign out): **Date** (today), **Name** and **Designation** (filled in automatically; if a person has no name yet they type it once), **Status** (On field, WFH, Office, Sick leave, Vacation leave, Absent, No work no pay) and **Particular** (what they are working on).
- It is saved as that day's entry, the person's **status message** is set automatically (e.g. "WFH · Dec 11", visible in direct messages), and the entry appears in the **Team calendar** as a colour-coded tag on that day.
- **Remarks:** added later in the **Daily Tracker** tab on that day's entry (as many as needed, each with its time).
- The tab also has: today's entry (with *Edit status / particular*), a **Team board** (everyone's entries for any day, with date arrows), and **My history**. Admins also see who has **not filled in yet** and can **Export month (CSV)**.
- **Edit window:** status, particular and remarks can be changed for **2 days** after filing; entries can never be deleted. If the portal stays open past midnight, the pop-up appears again the next time the tab is reopened.
- **Visibility:** the whole team can see each other's tracker entries (needed for the team board and calendar).
- The calendar's "Out today" line still shows approved leave only; a new "Daily tracker today" line summarises the statuses.

**Chat:** messages can now be **edited** by their sender (pencil icon; shown as "edited") but **never deleted**, not even by super admins. Deleting a channel removes the channel and hides its messages (they stay stored but nobody can open them).

**Clock:** the portal's top strip shows the current time and date beside Sign out.

**Support chat (Crisp):** no longer loaded inside the portal; it still appears on the public website.


---
# Part 14: day details, interactive team board, weekend option

**Setup:** republish **firestore.rules** (adds the new "weekend / no work" status). Nothing else.

**Team calendar: day details.** Double-click a day (on a phone: tap the day, then **Open details**) to see a table for that day with **Employee, Designation, Status, Particular and Remarks** for everyone who has a daily tracker entry, plus a tag for anyone on approved leave (admins also see pending leave requests). A summary of counts per status sits above the table.

**Daily Tracker: team board as a table.** Columns: Name, Designation, Status, Particular, Remarks (count) and the time filed. It is interactive:
- **Click a row** to expand the full particular and all remarks.
- **Click a column title** to sort (click again to reverse).
- **Status chips** above the table (with counts) filter by status; the **search box** filters by name, designation, particular or remarks.
- Date arrows / date picker move between days. Admins see who has not filled in yet and can export the month as CSV.

**Weekend / no work.** The required daily pop-up has a **"Weekend / no work today"** checkbox (ticked automatically on Saturdays and Sundays, and it can be used for holidays too). When ticked, the status and particular fields are hidden and the entry is saved as "No work (weekend)" with the matching status message. These entries do not add tags to the calendar days (to avoid clutter) but they do appear in the day-details table and on the team board.
