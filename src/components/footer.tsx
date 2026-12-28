import Link from "next/link";
import { YearStamp } from "@/components/year-stamp";

const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "2348000000000";

export function Footer() {
  return (
    <footer className="mt-6 rounded-t-[2rem] border-t border-border bg-surface pb-24 lg:mt-12 lg:pb-0 [body:has(#sticky-cart)_&]:pb-44 lg:[body:has(#sticky-cart)_&]:pb-0">
      <div className="container-page grid gap-8 py-10 md:grid-cols-4 lg:py-12">
        <div>
          <div className="flex items-center gap-2 font-display text-lg font-semibold text-brand-dark">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand text-white">
              EG
            </span>
            EasyGet
          </div>
          <p className="mt-3 max-w-xs text-sm text-muted">
            Pharmacy and food delivery for your neighbourhood — verified
            medication and fresh meals, fast.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-foreground">Shop</h3>
          <ul className="mt-1 text-sm text-muted">
            <li><Link href="/pharmacy" className="inline-flex min-h-8 items-center hover:text-brand">Pharmacy</Link></li>
            <li><Link href="/food-market" className="inline-flex min-h-8 items-center hover:text-brand">Food Market</Link></li>
            <li><Link href="/grocery-concierge" className="inline-flex min-h-8 items-center hover:text-brand">Grocery Concierge</Link></li>
            <li><Link href="/catering" className="inline-flex min-h-8 items-center hover:text-brand">Catering &amp; Events</Link></li>
            <li><Link href="/cart" className="inline-flex min-h-8 items-center hover:text-brand">Cart</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-foreground">Support</h3>
          <ul className="mt-1 text-sm text-muted">
            <li>
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-8 items-center hover:text-brand"
              >
                WhatsApp Business
              </a>
            </li>
            <li className="flex min-h-8 items-center">24/7 pharmacist on standby</li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-foreground">Legal</h3>
          <ul className="mt-1 text-sm text-muted">
            <li className="flex min-h-8 items-center">Privacy Policy</li>
            <li className="flex min-h-8 items-center">Terms of Service</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border py-6 text-center text-xs text-muted">
        © <YearStamp /> EasyGet Emporium. All rights reserved.
      </div>
    </footer>
  );
}
