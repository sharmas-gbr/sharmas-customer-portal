# Sharmas Customer Portal – Branded Edition

Premium German customer-registration portal for Gastronomiebedarf Sharmas GbR.

## Updated in this edition

- Official Sharmas logo included in a small, elegant format
- New black, burgundy and gold brand palette
- Refined premium landing page and form styling
- Improved customer-type cards, fields and upload areas
- Redesigned success page with reference number
- Clear four-step processing timeline
- Processing time and support information
- Branded admin dashboard
- Responsive desktop and mobile layout
- Favicon based on the Sharmas logo

## Run locally

1. Extract the ZIP.
2. Open the project folder in VS Code.
3. Open the terminal.
4. Run:

```bash
npm install
npm run dev
```

Customer portal: `http://localhost:3000`

Admin dashboard: `http://localhost:3000/admin`

## Current storage mode

This version works in local/demo mode. Registrations and admin changes are stored in the browser's localStorage. Selected document names are stored, but document files are not uploaded yet.

Before live use, connect the included Supabase schema so registrations and documents are stored centrally and securely.

## Website connection

After deployment to Vercel, replace the Google Form link behind the `Registrieren` button on `sharmas.de` with the deployed portal URL. A custom subdomain such as `registrierung.sharmas.de` can also be connected.


## Final design update

This edition includes the compact Sharmas logo, premium branded onboarding wizard, privacy messaging, refined upload cards, an improved success timeline without a promised processing time, and updated footer links.

## Website-matched design update

This edition uses the Sharmas burgundy, gold, ivory and charcoal palette across the customer portal and admin dashboard. It also includes a final confirmation checkbox on the review step and a copy button for the reference number.
