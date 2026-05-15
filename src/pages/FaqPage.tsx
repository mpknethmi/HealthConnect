import { Link } from "react-router-dom";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";

const faqItems = [
  {
    q: "Do I need an account to view hospitals and doctors?",
    a: "No. You can browse hospitals and doctors pages without logging in.",
  },
  {
    q: "Can I request ambulance support from HealthConnect?",
    a: "Yes. Emergency workflows are available, and signed-in users get live status visibility.",
  },
  {
    q: "How accurate are doctor availability slots?",
    a: "Listings show basic availability windows. Real-time slots are available after sign-in.",
  },
  {
    q: "Is my health data secure?",
    a: "HealthConnect is designed with role-based access and healthcare-focused security practices.",
  },
];

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-background pb-36 md:pb-0">
      <PublicNavbar />
      <section className="container mx-auto px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-4xl">
          <p className="text-sm font-medium text-primary">FAQ</p>
          <h1 className="mt-2 text-3xl sm:text-5xl font-bold tracking-tight">Frequently asked questions</h1>
          <p className="mt-4 text-muted-foreground">
            Quick answers to common questions about HealthConnect.
          </p>

          <div className="mt-8 rounded-2xl border bg-card p-4 sm:p-6">
            <Accordion type="single" collapsible className="w-full">
              {faqItems.map((item, index) => (
                <AccordionItem key={item.q} value={`item-${index}`}>
                  <AccordionTrigger>{item.q}</AccordionTrigger>
                  <AccordionContent>{item.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/contact">
              <Button className="w-full sm:w-auto">Still have questions?</Button>
            </Link>
            <Link to="/">
              <Button variant="outline" className="w-full sm:w-auto">Back to Home</Button>
            </Link>
          </div>
        </div>
      </section>
      <PublicFooter />
    </div>
  );
}
