import Link from "next/link";
import { PRICE, REFUND_DAYS, TRIAL_DAYS } from "@/lib/plan";
import { ContactDetails } from "../contact-details";

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <h1 className="text-3xl font-bold mb-2">Terms of Service</h1>
        <p className="text-muted text-sm mb-8">Last updated: December 29, 2026</p>

        <div className="space-y-8 text-sm leading-relaxed text-foreground/80">
          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">1. Acceptance of Terms</h2>
            <p>
              By accessing or using MorningHQ (&quot;the Service&quot;), you agree to be bound by these
              Terms of Service. If you do not agree to these terms, do not use the Service.
            </p>
            <p className="mt-3">
              MorningHQ is a product of Creative Insights Media (Pty) Ltd, a company registered in South
              Africa. These Terms are an agreement between you and that company, and &quot;we&quot; and
              &quot;us&quot; mean that company.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">2. Description of Service</h2>
            <p>
              MorningHQ is a care coordination tool that helps families manage daily care for aging
              loved ones. The Service allows users to track medications, log daily check-ins, store
              emergency medical information, and coordinate with other family members through shared
              care circles.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">3. Not Medical Advice</h2>
            <p>
              <strong>MorningHQ is not a medical device, medical service, or healthcare provider.</strong>{" "}
              The Service is a coordination and organizational tool only. It does not provide medical
              advice, diagnoses, or treatment recommendations. Always consult a qualified healthcare
              professional for medical decisions. Do not rely solely on MorningHQ for medication
              management — always verify medication schedules, dosages, and instructions with a
              doctor or pharmacist. Dose reminders are optional and can be late or fail to arrive, so do not
              rely on them. In a medical emergency, call 911 or your local emergency number
              immediately.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">4. User Accounts</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>You must be at least 18 years old to create an account.</li>
              <li>You are responsible for maintaining the security of your account credentials.</li>
              <li>You are responsible for all activity that occurs under your account.</li>
              <li>You must provide accurate and complete information when creating your account.</li>
              <li>
                You are responsible for the accuracy of all health information, medication details,
                and emergency information you enter into the Service.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">5. Care Circles</h2>
            <p>
              When you create a care circle, you confirm that the care recipient agrees to their health
              information being stored and shared here, or that you have legal authority to agree for
              them. You may invite other users to join. By inviting someone,
              you grant them access to view and contribute to the care circle&apos;s shared information,
              including medications, check-ins, and emergency information. You can remove members from
              your care circle at any time. You are responsible for ensuring that all members of your
              care circle have appropriate authorization to access the care recipient&apos;s information.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">6. Acceptable Use</h2>
            <p className="mb-3">You agree not to:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Use the Service for any unlawful purpose</li>
              <li>Enter false or misleading health information for another person</li>
              <li>Share access to care circles with unauthorized individuals</li>
              <li>Attempt to gain unauthorized access to other users&apos; data</li>
              <li>Use the Service to harass, abuse, or harm another person</li>
              <li>Interfere with or disrupt the Service or its infrastructure</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">7. Subscription and Payment</h2>
            <p className="mb-3">
              MorningHQ starts with a free trial, and you will only be charged if you choose to subscribe.
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                Each care circle has a {TRIAL_DAYS}-day free trial, which starts when its first medicine is
                added. No card is needed, and the trial never turns into a paid plan by itself.
              </li>
              <li>
                A subscription costs {PRICE} a month per care circle, plus sales tax where it applies. Only
                the person who created the circle pays. People they invite join free.
              </li>
              <li>
                It renews and is charged every month until you cancel. You can cancel online at any time
                from the Subscription page, and it then ends when the month you paid for is over.
              </li>
              <li>
                Without a trial or subscription, everyone in the circle can still view and download its
                information and update the emergency card, but can&apos;t add new doses, medicines or check-ins.
              </li>
              <li>
                Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant
                of Record for all our orders. Paddle provides all customer service inquiries about payments and
                handles returns.
              </li>
              <li>
                You can ask for a refund within {REFUND_DAYS} days of a payment. See
                our <Link href="/refunds" className="underline">Refund Policy</Link>.
              </li>
              <li>If we change the price, we will tell you before it applies to you, so that you can cancel first.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">8. Limitation of Liability</h2>
            <p>
              To the maximum extent permitted by law, MorningHQ and its operators shall not be liable
              for any indirect, incidental, special, consequential, or punitive damages, including but
              not limited to loss of data, personal injury, or damages arising from missed medications,
              incorrect information, or reliance on the Service for medical decisions. The Service is
              provided &quot;as is&quot; and &quot;as available&quot; without warranties of any kind,
              either express or implied. Our total liability for any claim arising from or related to
              the Service shall not exceed the amount you paid us in the 12 months preceding the claim.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">9. Indemnification</h2>
            <p>
              You agree to indemnify and hold harmless MorningHQ and its operators from any claims,
              damages, losses, or expenses (including legal fees) arising from your use of the Service,
              your violation of these Terms, or your violation of any rights of another person.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">10. Termination</h2>
            <p>
              We may suspend or terminate your access to the Service at any time for violation of these
              Terms or for any other reason at our discretion. You may delete your account at any time from the Account page in the app.
              Upon termination, your right to use the Service ceases immediately, though provisions that
              by their nature should survive (such as limitation of liability) will continue to apply.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">11. Changes to Terms</h2>
            <p>
              We may modify these Terms at any time. We will notify you of material changes by posting
              the updated Terms on this page and updating the &quot;Last updated&quot; date. Your continued
              use of the Service after changes constitutes acceptance of the modified Terms.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">12. Governing Law</h2>
            <p>
              These Terms shall be governed by and construed in accordance with the laws of the
              United States, without regard to conflict of law principles.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">13. Contact Us</h2>
            <p>
              If you have questions about these Terms of Service, please contact us.
            </p>
            <ContactDetails />
          </section>
        </div>
      </div>
    </div>
  );
}
