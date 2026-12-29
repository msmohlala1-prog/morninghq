import { ContactDetails } from "../contact-details";

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <h1 className="text-3xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-muted text-sm mb-8">Last updated: December 29, 2026</p>

        <div className="space-y-8 text-sm leading-relaxed text-foreground/80">
          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">1. Introduction</h2>
            <p>
              MorningHQ is a product of Creative Insights Media (Pty) Ltd (&quot;we,&quot; &quot;our,&quot; or
              &quot;us&quot;), a company registered in South Africa, which operates the MorningHQ application and website.
              This Privacy Policy explains how we collect, use, disclose, and protect your personal
              information when you use our service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">2. Information We Collect</h2>
            <p className="mb-3">We collect the following types of information:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Account Information:</strong> Name, email address, and password when you create an account.
              </li>
              <li>
                <strong>Care Circle Information:</strong> Names, ages, and health conditions of care recipients
                that you voluntarily provide.
              </li>
              <li>
                <strong>Health-Related Information:</strong> Medication details, daily check-in data (mood, energy,
                pain levels), and emergency medical information (blood type, allergies, doctor information)
                that you voluntarily enter. We ask you to confirm that the care recipient agrees, or that
                you have legal authority to agree for them, before a care circle is created, and we keep
                a record of that confirmation. You can withdraw it by deleting the care circle.
              </li>
              <li>
                <strong>Usage Data:</strong> Information about how you interact with our service, including
                log data and device information.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">3. How We Use Your Information</h2>
            <p className="mb-3">We use the information we collect to:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Provide, maintain, and improve our service</li>
              <li>Display your care circle&apos;s information to authorized members</li>
              <li>Send you emails about your account, such as password resets</li>
              <li>Respond to your requests and support inquiries</li>
              <li>Protect against fraud and unauthorized access</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">4. Data Sharing</h2>
            <p className="mb-3">
              We do not sell, rent, or trade your personal information to third parties. We may share
              your information only in these circumstances:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Within Your Care Circle:</strong> Information you enter is visible to other members
                of your care circle whom you have invited.
              </li>
              <li>
                <strong>Service Providers:</strong> We use Supabase for data storage and authentication,
                Vercel for hosting, GitHub to make and store encrypted daily backups, Resend to send account emails such as password resets, and ImprovMX to forward emails you send to our support address. These providers process data on our behalf. If you turn on dose reminders, the notification service of your browser or phone (such as Apple or Google) delivers them, encrypted. We store that device&apos;s notification address until you turn reminders off or sign out. If you choose to sign in with Google, Google shares your name and email address with us.
              </li>
              <li>
                <strong>Payments:</strong> If you subscribe, Paddle takes the payment as the seller of record.
                We give Paddle your email address and an ID for your care circle, never any health
                information. You give your card and billing details to Paddle directly. We receive and keep only the
                subscription&apos;s status, dates and Paddle&apos;s reference numbers. Paddle&apos;s own code loads only when you open its payment window from the
                Subscription page.
              </li>
              <li>
                <strong>Legal Requirements:</strong> We may disclose information if required by law or to
                protect the rights, safety, or property of our users.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">5. Data Security</h2>
            <p>
              We implement appropriate technical and organizational measures to protect your personal
              information. All data is encrypted in transit (TLS/SSL) and at rest. Access to care circle
              data is restricted through row-level security policies, ensuring users can only access
              data belonging to their own care circles. However, no method of transmission or storage
              is 100% secure, and we cannot guarantee absolute security.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">6. Data Retention</h2>
            <p>
              We retain your personal information for as long as your account is active or as needed to
              provide our services. You can delete a care circle you created, or your whole account, at any
              time from the Account page in the app. This removes the information from our database straight
              away and can&apos;t be undone. Encrypted backup copies are deleted within 30 days. Entries you made in another family&apos;s care circle stay with
              that family, without your name. Our service providers may keep technical logs for a limited
              time. If you can&apos;t sign in, contact us and we will delete your data within 30 days of a
              verified request, unless we are required by law to retain it.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">7. Your Rights</h2>
            <p className="mb-3">Depending on your location, you may have the right to:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Access the personal information we hold about you</li>
              <li>Correct inaccurate or incomplete information</li>
              <li>Request deletion of your personal information</li>
              <li>Object to or restrict certain processing of your data</li>
              <li>Export your data in a portable format, which you can do from the Account page</li>
            </ul>
            <p className="mt-3">
              California residents have additional rights under the CCPA, including the right to know
              what personal information is collected and the right to opt out of the sale of personal
              information. We do not sell personal information.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">8. Children&apos;s Privacy</h2>
            <p>
              Our service is not directed to children under 13. We do not knowingly collect personal
              information from children under 13. If you believe a child has provided us with personal
              information, please contact us and we will delete it.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">9. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will notify you of any material
              changes by posting the updated policy on this page and updating the &quot;Last updated&quot; date.
              Your continued use of the service after changes constitutes acceptance of the updated policy.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">10. Contact Us</h2>
            <p>
              If you have questions about this Privacy Policy or wish to exercise your data rights,
              please contact us.
            </p>
            <ContactDetails />
          </section>
        </div>
      </div>
    </div>
  );
}
