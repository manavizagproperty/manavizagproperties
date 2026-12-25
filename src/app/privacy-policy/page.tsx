import type { Metadata } from "next";
import { LegalPage } from "@/components/content/legal-page";

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy-policy" } };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="4 December 2026">
      <p>
        This policy explains what personal data Mana Vizag Properties (“we”, “us”) collects, why, and the choices you have. It is intended to align with India&apos;s Digital
        Personal Data Protection Act, 2023 and applicable rules.
      </p>
      <h2>Data we collect</h2>
      <ul>
        <li>Account details: name, mobile number, email address, password (stored only as a salted hash) and your chosen roles.</li>
        <li>Listing details you submit, including photos, location, contact details and any private documents you upload for verification.</li>
        <li>Enquiries and visit requests: the details you enter, the property concerned and status updates.</li>
        <li>Usage data: properties you save, compare or view while signed in, and basic technical logs (IP address, browser) used for security.</li>
        <li>Location: only when you choose “Near me” or “I&apos;m at the property”, and only in your browser for that action.</li>
        <li>“Viewing now” counts: while a property page is open your browser sends an anonymous random ID every 30 seconds so we can show how many people are looking at that property at the same time. It is not linked to your account, is removed when you leave the page, and any leftovers are cleared automatically.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To run the marketplace — show listings, connect enquirers with owners/agents and coordinate property visits.</li>
        <li>To verify mobile numbers and emails with one-time codes and to keep accounts secure.</li>
        <li>To send the notifications you have enabled (in-app, email, SMS or WhatsApp).</li>
        <li>To review listings, investigate reports of suspicious listings and comply with legal obligations.</li>
      </ul>
      <h2>Who we share it with</h2>
      <p>
        When you send an enquiry or visit request, your name, mobile number, email (if given) and message are shared with that listing&apos;s owner or agent. An owner&apos;s phone
        number is shown publicly only if they choose to show it. We use service providers for hosting, storage, email, SMS and WhatsApp delivery; they process data on our
        instructions. We do not sell personal data.
      </p>
      <h2>Retention</h2>
      <p>We keep account and listing data while your account is active and for a reasonable period afterwards for legal and security purposes, then delete or anonymise it.</p>
      <h2>Your rights</h2>
      <p>
        You can access and correct your details in your dashboard, change notification preferences, and request deletion of your account or a copy of your data by contacting
        us. You may also raise a grievance with our Grievance Officer (details to be added) or the Data Protection Board of India.
      </p>
      <h2>Contact</h2>
      <p>Questions about this policy can be sent through the Contact page.</p>
    </LegalPage>
  );
}
