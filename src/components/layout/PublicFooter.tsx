import { Link } from "react-router-dom";

export function PublicFooter() {
  return (
    <footer className="border-t bg-muted/30">
      <div className="container mx-auto px-4 py-8 sm:py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2">
              <img src="/logo.png" alt="HealthConnect logo" className="h-7 w-7 object-contain" />
              <p className="text-base font-semibold text-foreground">HealthConnect</p>
            </div>
            <p className="mt-3 max-w-md text-sm text-muted-foreground">
              Emergency-first healthcare platform for faster response, nearby hospital discovery, and trusted doctor access.
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold text-foreground">Company</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
              <Link to="/about" className="hover:text-foreground">About</Link>
              <Link to="/contact" className="hover:text-foreground">Contact</Link>
              <Link to="/faq" className="hover:text-foreground">FAQ</Link>
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-foreground">Emergency</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
              <Link to="/hospitals" className="hover:text-foreground">Find Hospitals</Link>
              <Link to="/doctors" className="hover:text-foreground">Find Doctors</Link>
              <Link to="/emergency-info" className="hover:text-foreground">Emergency Info</Link>
            </div>
          </div>
        </div>

        <div className="mt-8 border-t pt-4 text-xs sm:text-sm text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <p>© 2026 HealthConnect. All rights reserved.</p>
          <p>Built for responsive emergency care access.</p>
        </div>
      </div>
    </footer>
  );
}
