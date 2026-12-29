import { Heart, Shield, Users, Clock, ChevronRight, Sun } from "lucide-react";
import Link from "next/link";
import { PRICE, TRIAL_DAYS } from "@/lib/plan";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <nav className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sun className="w-8 h-8 text-primary" />
          <span className="text-xl font-semibold tracking-tight">MorningHQ</span>
        </div>
        <Link
          href="/login"
          className="bg-foreground text-background px-5 py-2.5 rounded-full text-sm font-medium hover:opacity-90 transition-opacity"
        >
          Sign In
        </Link>
      </nav>

      <section className="max-w-6xl mx-auto px-6 pt-16 pb-24">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 bg-primary-light text-primary-dark px-4 py-1.5 rounded-full text-sm font-medium mb-6">
            <Heart className="w-4 h-4" />
            Care coordination made simple
          </div>
          <h1 className="text-5xl sm:text-6xl font-bold tracking-tight leading-[1.1] mb-6">
            Your family&apos;s daily
            <br />
            <span className="text-primary">care headquarters</span>
          </h1>
          <p className="text-xl text-muted leading-relaxed mb-10 max-w-xl">
            Coordinate medications, daily check-ins, and emergency info for your
            aging parents — with everyone in the family on the same page.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/signup"
              className="bg-primary text-white px-8 py-3.5 rounded-full text-base font-semibold hover:bg-primary-dark transition-colors inline-flex items-center justify-center gap-2"
            >
              Create your care circle
              <ChevronRight className="w-4 h-4" />
            </Link>
            <a href="#features" className="border border-card-border px-8 py-3.5 rounded-full text-base font-medium hover:bg-muted-light transition-colors text-center">
              Learn More
            </a>
          </div>
          <p className="text-sm text-muted mt-4">
            <strong className="text-foreground">{TRIAL_DAYS} days free</strong>, then {PRICE} a month for the whole family. No card needed to start.{" "}
            <Link href="/pricing" className="underline">See pricing</Link>
          </p>
        </div>
      </section>

      <section id="features" className="bg-card border-y border-card-border">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <h2 className="text-3xl font-bold mb-4 text-center">
            Everything your care team needs
          </h2>
          <p className="text-muted text-center mb-14 max-w-lg mx-auto">
            No more scattered WhatsApp messages or forgotten medications.
            One place for everything.
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <FeatureCard
              icon={<Clock className="w-6 h-6" />}
              title="Medication Tracking"
              description="Set schedules and confirm when pills are taken. Choose a phone reminder if a dose goes unrecorded. Everyone sees the status."
              color="bg-primary-light text-primary-dark"
            />
            <FeatureCard
              icon={<Heart className="w-6 h-6" />}
              title="Daily Check-ins"
              description="Quick mood, energy, and pain updates. See how the last few days have been."
              color="bg-accent-green-light text-accent-green"
            />
            <FeatureCard
              icon={<Shield className="w-6 h-6" />}
              title="Emergency Card"
              description="Blood type, allergies, medications, and doctor info in one place, ready to show paramedics."
              color="bg-accent-red-light text-accent-red"
            />
            <FeatureCard
              icon={<Users className="w-6 h-6" />}
              title="Family Circle"
              description="Invite siblings and caregivers. Everyone stays informed with a shared activity feed."
              color="bg-accent-blue-light text-accent-blue"
            />
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold mb-14 text-center">
          Set up in 2 minutes
        </h2>
        <div className="grid md:grid-cols-3 gap-10">
          <Step number="1" title="Create a Care Circle" description="Name it after your parent. Add their conditions and medications." />
          <Step number="2" title="Invite your family" description="Share a link with siblings, partners, or neighbors. They join instantly." />
          <Step number="3" title="Coordinate daily" description="Track medications, check in, and see what everyone's doing — from anywhere." />
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-20">
        <div className="bg-foreground text-background rounded-3xl p-10 sm:p-14 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">
            Start caring better, together
          </h2>
          <p className="text-background/70 mb-8 max-w-md mx-auto">
            Free for {TRIAL_DAYS} days, then {PRICE} a month if you choose to continue. No card needed to start, and family you invite always join free.
          </p>
          <Link
            href="/signup"
            className="inline-block bg-primary text-white px-8 py-3 rounded-full font-semibold hover:bg-primary-dark transition-colors"
          >
            Create your care circle
          </Link>
        </div>
      </section>

      <footer className="border-t border-card-border">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-muted">
            <Sun className="w-5 h-5" />
            <span className="text-sm">MorningHQ</span>
          </div>
          <div className="flex flex-wrap justify-center items-center gap-4">
            <Link href="/pricing" className="text-sm text-muted hover:text-foreground transition-colors">Pricing</Link>
            <Link href="/refunds" className="text-sm text-muted hover:text-foreground transition-colors">Refunds</Link>
            <Link href="/privacy" className="text-sm text-muted hover:text-foreground transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="text-sm text-muted hover:text-foreground transition-colors">Terms of Service</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description, color }: {
  icon: React.ReactNode;
  title: string;
  description: string;
  color: string;
}) {
  return (
    <div className="bg-background rounded-2xl p-6 border border-card-border">
      <div className={`w-12 h-12 rounded-xl ${color} flex items-center justify-center mb-4`}>
        {icon}
      </div>
      <h3 className="font-semibold text-lg mb-2">{title}</h3>
      <p className="text-muted text-sm leading-relaxed">{description}</p>
    </div>
  );
}

function Step({ number, title, description }: { number: string; title: string; description: string }) {
  return (
    <div className="text-center">
      <div className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center text-xl font-bold mx-auto mb-4">
        {number}
      </div>
      <h3 className="font-semibold text-lg mb-2">{title}</h3>
      <p className="text-muted text-sm leading-relaxed">{description}</p>
    </div>
  );
}
