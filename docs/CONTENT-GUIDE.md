# How to edit your website

A one-page guide for Nora. No coding needed: everything happens in your browser.

## What you need (once)

- A GitHub account with **Write** access to the website repository (your developer sets this up;
  you will get an email invitation from GitHub: click **Accept invitation**).

## Log in

1. Go to **https://radikal.co/admin**.
   _You see a white page with the RADIKAL logo and one dark button: "Login with GitHub"._
2. Click **Login with GitHub**. A small window opens.
   _The first time, GitHub asks "Authorize RADIKAL website CMS?" with a green **Authorize** button.
   Click it._ The window closes by itself.
3. You are in. _On the left you see "Collections" with two entries: **Site settings** and
   **Pages**. At the top: "Contents" and "Media"._

If you see "Your GitHub account does not have write access", ask your developer to add you as a
collaborator.

## Change text on a page

1. Click **Pages**. _A list of all pages appears: Home, Invest in Saradi, Our Story, …_
2. Click the page, e.g. **Our Story**. _The editor opens. Fields are in the order of the page,
   top to bottom._
3. At the top: **Page name** and **Search engines and sharing** (the title and short description
   Google shows; click it to open).
4. Below: **Page sections (top to bottom)**. Each grey bar is one section of the page, labelled
   with its heading (for example "Text block … About"). Click a bar to open it.
5. Change the text. In longer texts you can use **B** (bold), _I_ (italic), the link button and
   bullet lists. Leave an empty line between paragraphs.
6. Click **Publish** (top right) → **Publish now**. _A green message says "Entry saved"._
7. Wait one to two minutes, then reload the website. Your change is live.

## Change a picture

1. Open the section that holds the picture. You see **Image** (a thumbnail with "Choose different
   image" and "Remove image") and **Image description (alt text)** right below.
2. Click **Choose different image** → **Upload** → pick the file from your computer (JPG or PNG;
   large photos are fine, the site resizes them) → **Choose selected**.
3. Update the **Image description**: one short sentence saying what the photo shows, e.g.
   "Women seated in a circle during a training session". This is read aloud to blind visitors and
   helps Google. Never leave it as a file name like "IMG_2720.jpg".
4. **Publish → Publish now**.

## Add, remove or reorder sections

- **Reorder:** drag a section bar up or down by its handle (the dotted grip on the bar).
- **Add:** at the bottom of "Page sections", click **Add section** and choose a type:
  _Text block_ (heading, text, optional photo and button), _List of items_ (cards like the values
  or solutions), _Call to action_, _Donation levels_, _Photo gallery_, _Questions and answers_,
  _Social account or podcast_, _Video_, _Hero_.
- **Remove:** click the **×** on the right of a section bar.
- The **first section of a page must have a heading**: it becomes the page title that Google reads.

Every section has a **Background colour** (cream, pale green, sage green, moss green, forest green)
so you can keep the alternating look.

## Change the menu, footer, contact details or social links

**Site settings** → **Site settings**. Groups: Header, Main menu, Contact details, Social media
links, Footer, Share links, Small interface texts, "Page not found" page, Search engine defaults.
To add a page to the menu, open **Main menu**, open a group and add a link with the page address
(for example `/our-story`).

## Buttons and links

A button has **Text** and **Link to**:

- a page on this site: starts with `/`, e.g. `/invest-in-saradi`
- a section on a page: `/fund-our-initiatives#makaya`
- another website: starts with `https://`
- an email: `mailto:info@radikal.co`

## Donation buttons

Each "Donation levels" section has a **Give button**. Today it opens an email to
info@radikal.co. When you have a payment page (Stripe, PayPal, Givebutter, Donorbox…), paste its
address into **Give button → Link to** and publish.

## Rules the site checks for you

The site checks every edit before it goes live. If something is missing (an empty required field,
a picture without description, a link that does not start with `/`, `https://` or `mailto:`), the
CMS shows a red message on the field and will not publish until it is fixed. Each field also has a
length limit shown in red if exceeded.

## If something goes wrong

Your published change did not appear after five minutes?

1. The site keeps showing **the last good version**: nothing is broken for visitors.
2. Most likely one field was not accepted. Ask your developer, or look yourself: on GitHub open the
   repository → the red ✗ next to the latest commit → **Details**; the message says which page and
   which field, e.g. `content/pages/faq.json: sections[0].items[2].question: must not be empty`
   (that is: FAQ page, first section, third question, empty).
3. Fix it in the CMS and publish again, **or** ask your developer to "revert the last content
   commit" (undo it). Your developer has the exact steps in the README.

## Good to know

- There is no "draft" step: **Publish now** goes live after the automatic rebuild.
- Two people editing the same page at the same time: the second save wins. Coordinate.
- Videos: keep them short (under 20 MB). Upload a captions file (.vtt) if people speak.
- Log out: click your avatar (top right) → **Log out**.
