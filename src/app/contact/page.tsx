import type { Metadata } from "next";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { ContactForm } from "@/components/interactive-site";
import { PageHero } from "@/components/site-primitives";

export const metadata: Metadata = {
  title: "Contact Cenexa Systems",
  description: "Let us talk about your business and the next useful step.",
};

export default function ContactPage() {
  const whatsappUrl =
    "https://wa.me/919994981576?text=" +
    encodeURIComponent("Hello Cenexa Systems, I would like to inquire about your services.");

  return (
    <CorporatePage>
      <PageHero
        eyebrow="Contact"
        title="Let us talk about your business."
        description="Share what you are trying to build, improve or automate. We will help you shape a practical next step."
      />
      <section className="cx-content-section cx-container">
        <div className="cx-contact-layout">
          <div>
            <p className="cx-eyebrow">Start here</p>
            <h2 className="cx-display-title">A clear brief is a good first conversation.</h2>
            <p className="cx-body-large">
              Tell us about your business, the service you are considering and the outcome you want to move toward.
            </p>
            <div id="whatsapp" className="cx-contact-cards">
              <div>
                <Mail size={18} />
                <a href="mailto:contact@cenexasystems.com" className="hover:underline">
                  contact@cenexasystems.com
                </a>
              </div>
              <div>
                <Phone size={18} />
                <a href="tel:+919994981576" className="hover:underline">
                  +91 9994981576
                </a>
              </div>
              <div>
                <MessageCircle size={18} />
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline font-semibold"
                >
                  WhatsApp: +91 9994981576 (Chat Live)
                </a>
              </div>
            </div>
            <div className="cx-blocked-note" style={{ borderColor: "#29c7a0" }}>
              <MessageCircle size={18} style={{ color: "#29c7a0" }} />
              <div>
                <strong>Direct WhatsApp Inquiries Active</strong>
                <p>
                  Inquiries are routed directly to client WhatsApp number +91 9994981576. Click the link above to chat immediately.
                </p>
              </div>
            </div>
          </div>
          <ContactForm />
        </div>
      </section>
    </CorporatePage>
  );
}
