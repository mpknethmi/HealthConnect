import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-background pb-36 md:pb-0">
      <PublicNavbar />
      <section className="container mx-auto px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm font-medium text-primary">Contact</p>
          <h1 className="mt-2 text-3xl sm:text-5xl font-bold tracking-tight">Get in touch with HealthConnect</h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Have questions about hospitals, doctors, or emergency support? Reach us anytime.
          </p>

          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <div className="rounded-2xl border bg-card p-6">
              <h2 className="text-xl font-semibold">Contact details</h2>
              <div className="mt-4 space-y-3 text-sm text-muted-foreground">
                <p className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-primary" /> support@healthconnect.example
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-primary" /> +91 90000 11223
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="rounded-2xl border bg-card p-6 space-y-4">
              <h2 className="text-xl font-semibold">Send a message</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input placeholder="Your name" required />
                <Input type="email" placeholder="Email address" required />
              </div>
              <Input placeholder="Subject" required />
              <Textarea placeholder="How can we help you?" className="min-h-[130px]" required />
              <Button type="submit" className="w-full sm:w-auto">Submit</Button>
              {submitted ? <p className="text-sm text-primary">Message submitted successfully. We will get back to you soon.</p> : null}
            </form>
          </div>

          <div className="mt-8">
            <Link to="/">
              <Button variant="outline">Back to Home</Button>
            </Link>
          </div>
        </div>
      </section>
      <PublicFooter />
    </div>
  );
}
